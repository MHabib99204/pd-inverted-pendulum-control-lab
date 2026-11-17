import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateMatlabAnalysis, validateMatlabAnalysisRequest, validateMatlabCapabilities, validateMatlabRequest, validateMatlabResult } from '../interactive-lab/lib/matlab-contract.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const isFile = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };

export async function findMatlabExecutable(configured = process.env.MATLAB_EXECUTABLE) {
  if (configured) {
    if (await isFile(configured)) return path.resolve(configured);
    throw new Error('MATLAB_EXECUTABLE does not point to a MATLAB executable.');
  }
  const executable = process.platform === 'win32' ? 'matlab.exe' : 'matlab';
  for (const folder of (process.env.PATH || '').split(path.delimiter).filter(Boolean)) {
    const candidate = path.join(folder, executable);
    if (await isFile(candidate)) return candidate;
  }
  const folders = process.platform === 'win32'
    ? [path.join(process.env.ProgramFiles || 'C:\\Program Files', 'MATLAB')]
    : ['/usr/local/MATLAB', '/opt/MATLAB', '/Applications'];
  for (const folder of folders) {
    let versions;
    try { versions = (await readdir(folder)).filter(v => /^R\d{4}[ab](?:\.app)?$/.test(v)).sort().reverse(); } catch { continue; }
    for (const version of versions) {
      const candidate = path.join(folder, version, 'bin', executable);
      if (await isFile(candidate)) return candidate;
    }
  }
  return null;
}

const matlabQuote = (value) => `'${value.replaceAll("'", "''")}'`;

export async function executeMatlab(operation, request, options = {}) {
  const functions = { check: 'pendulum_lab_capabilities', simulate: 'pendulum_lab_run', analyze: 'pendulum_lab_analyze' };
  if (!Object.hasOwn(functions, operation)) throw new Error('Unsupported MATLAB operation.');
  const executable = await (options.findExecutable || findMatlabExecutable)();
  if (!executable) throw new Error('MATLAB was not found. Set MATLAB_EXECUTABLE to the full path of bin/matlab.exe and restart the launcher.');
  const job = await mkdtemp(path.join(tmpdir(), 'pendulum-matlab-'));
  try {
    const input = path.join(job, 'request.json'), output = path.join(job, 'response.json');
    await writeFile(input, JSON.stringify(request), 'utf8');
    const expression = `addpath(${matlabQuote(path.join(options.root || root, 'matlab-simulink'))}); ${functions[operation]}(${matlabQuote(input)},${matlabQuote(output)});`;
    const args = [...(process.platform === 'win32' ? ['-wait'] : []), '-batch', expression];
    await new Promise((resolve, reject) => {
      const child = (options.spawn || spawn)(executable, args, { shell: false, windowsHide: true, cwd: job });
      let log = '', timedOut = false;
      const record = (chunk) => { log = (log + chunk.toString()).slice(-6000); };
      child.stdout?.on('data', record); child.stderr?.on('data', record);
      const timer = setTimeout(() => {
        timedOut = true;
        if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, shell: false }).once('error', () => child.kill());
        else child.kill('SIGKILL');
      }, options.timeoutMs || 180_000);
      child.once('error', (error) => { clearTimeout(timer); reject(error); });
      child.once('close', (code) => {
        clearTimeout(timer);
        if (timedOut) reject(new Error('MATLAB took longer than three minutes. Check its license/startup in the bridge terminal.'));
        else if (code !== 0) reject(new Error(`MATLAB could not complete the operation. ${log.slice(-2000)}`));
        else resolve();
      });
    });
    const contents = await readFile(output, 'utf8');
    if (Buffer.byteLength(contents) > 2_000_000) throw new Error('MATLAB returned an oversized result.');
    const result = JSON.parse(contents);
    return operation === 'simulate' ? validateMatlabResult(result) : operation === 'analyze' ? validateMatlabAnalysis(result) : validateMatlabCapabilities(result);
  } finally {
    try {
      // Windows may retain a directory handle briefly after MATLAB exits.
      // Node retries transient EBUSY/EPERM/ENOTEMPTY errors for recursive rm.
      await (options.removeJob || rm)(job, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (error) {
      // Cleanup must never replace a validated result or the real MATLAB error.
      // Leave only this job's temporary files; do not kill unrelated processes.
      console.warn(`MATLAB temporary folder cleanup deferred (${error.code || 'cleanup error'}): ${job}. Windows still may have a file open. The MATLAB result/error is preserved. You can remove this folder later when it is no longer locked.`);
    }
  }
}

function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  response.end(JSON.stringify(value));
}

async function body(request) {
  let text = '';
  for await (const chunk of request) {
    text += chunk.toString();
    if (Buffer.byteLength(text) > 8192) throw new Error('Request exceeds 8 KB.');
  }
  return JSON.parse(text || '{}');
}

export function createBridge(options = {}) {
  let busy = false;
  const run = options.executeMatlab || executeMatlab;
  const locate = options.findExecutable || findMatlabExecutable;
  return createServer(async (request, response) => {
    const expectedHost = `127.0.0.1:${request.socket.localPort}`;
    const origin = `http://${expectedHost}`;
    // The local app and API share one origin. Never expose MATLAB execution to
    // a page on another website or bind this server to a public interface.
    if (request.headers.host !== expectedHost || (request.headers.origin && request.headers.origin !== origin) || request.headers['sec-fetch-site'] === 'cross-site') return json(response, 403, { error: 'Open the address printed by the Windows launcher.' });
    if (request.method === 'GET' && request.url === '/') {
      try {
        const html = await readFile(options.appPath || path.join(root, 'index.html'));
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "frame-ancestors 'none'" });
        response.end(html);
      } catch { json(response, 503, { error: 'The app bundle is missing. Build it with pnpm export:matlab or use the complete Windows ZIP.' }); }
      return;
    }
    if (request.method === 'GET' && request.url === '/api/matlab/status') {
      try { json(response, 200, { bridge: true, matlabInstalled: Boolean(await locate()), busy }); }
      catch (error) { json(response, 503, { error: error.message }); }
      return;
    }
    const operation = request.url === '/api/matlab/check' ? 'check' : request.url === '/api/matlab/simulate' ? 'simulate' : request.url === '/api/matlab/analyze' ? 'analyze' : null;
    if (!operation || request.method !== 'POST') return json(response, 404, { error: 'Unknown endpoint.' });
    if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') return json(response, 415, { error: 'Send application/json.' });
    if (busy) return json(response, 409, { error: 'MATLAB is already running an operation. Wait for it to finish.' });
    // Reserve the process slot before reading the body so concurrent requests
    // cannot both launch MATLAB while awaiting their input.
    busy = true;
    try {
      let input;
      try { const value = await body(request); input = operation === 'simulate' ? validateMatlabRequest(value) : operation === 'analyze' ? validateMatlabAnalysisRequest(value) : {}; }
      catch (error) { json(response, 400, { error: error.message }); return; }
      const result = await run(operation, input);
      json(response, 200, operation === 'simulate' ? validateMatlabResult(result) : operation === 'analyze' ? validateMatlabAnalysis(result) : result);
    } catch (error) { json(response, 503, { error: error.message }); }
    finally { busy = false; }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const appIndex = process.argv.indexOf('--app');
  const appPath = appIndex >= 0 ? path.resolve(process.argv[appIndex + 1]) : undefined;
  const server = createBridge({ appPath });
  server.on('error', error => { console.error(`Could not start the local MATLAB bridge: ${error.message}`); process.exitCode = 1; });
  server.listen(8765, '127.0.0.1', () => {
    console.log('\nPD Pendulum MATLAB bridge\nOpen http://127.0.0.1:8765/ in Chrome or Edge.\nKeep this window open. Press Ctrl+C to stop.\n');
  });
}
