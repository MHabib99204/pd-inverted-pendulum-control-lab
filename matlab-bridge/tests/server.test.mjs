import test from 'node:test';
import assert from 'node:assert/strict';
import { once, EventEmitter } from 'node:events';
import { request as httpRequest } from 'node:http';
import { PassThrough } from 'node:stream';
import { rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createBridge, findMatlabExecutable, executeMatlab } from '../server.mjs';

const request = { schemaVersion: 1, parameters: { m: 1, L: 1, g: 9.81, Kp: -19.62, Kd: -4, reference: 0, disturbance: 0 }, initialState: { theta: .1, omega: 0 }, duration: 1, sampleTime: .01 };
// Explicit test fixture. This is never used by the production server as fallback.
const result = { ...request, engine: 'MATLAB/Simulink', release: 'TEST FIXTURE', model: 'fixture.slx', samples: [
  { t: 0, theta: .1, omega: 0, control: 1.962, reference: 0, disturbance: 0 },
  { t: 1, theta: .01, omega: -.02, control: .1, reference: 0, disturbance: 0 },
] };
async function start(options, fn) {
  const server = createBridge(options);
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  try { await fn(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
const post = (base, body, headers = {}) => fetch(base + '/api/matlab/simulate', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('bridge passes validated parameters to its MATLAB adapter and returns the logged samples', async () => {
  let received;
  await start({ executeMatlab: async (operation, value) => { received = { operation, value }; return result; } }, async base => {
    const response = await post(base, request);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), result);
    assert.deepEqual(received, { operation: 'simulate', value: request });
  });
});

test('Routh analysis runs independently of Simulink and rejects invalid requests or output', async () => {
  const calls = [];
  const input = { schemaVersion: 1, analysis: 'routh', parameters: request.parameters, frequency: { min: .01, max: 1000 }, gainMax: 10 };
  let invalidOutput = false;
  await start({ executeMatlab: async (operation, value) => {
    calls.push({ operation, value });
    return { ...value, engine: invalidOutput ? 'browser' : 'MATLAB', release: 'TEST FIXTURE', title: 'Routh', axisDescription: 'Rows',
      transferFunctions: { plant: 'G', controller: 'C', loop: 'L', closedLoop: 'T' }, poles: [{ real: -2, imag: 2.41 }, { real: -2, imag: -2.41 }],
      routh: { coefficients: [1, 4, 9.81], rows: [[1, 9.81], [4, 0], [9.81, 0]], firstColumn: [1, 4, 9.81], signChanges: 0, rightHalfPlanePoles: 0, imaginaryAxisPoles: 0, status: 'stable', notes: [] } };
  } }, async base => {
    const analyze = body => fetch(base + '/api/matlab/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const response = await analyze(input);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).analysis, 'routh');
    assert.deepEqual(calls, [{ operation: 'analyze', value: input }]);
    assert.equal((await analyze({ ...input, analysis: 'execute' })).status, 400);
    assert.equal((await analyze({ ...input, frequency: { min: 2, max: 1 } })).status, 400);
    assert.equal(calls.length, 1);
    invalidOutput = true;
    assert.equal((await analyze(input)).status, 503);
  });
});

test('cross-origin requests, invalid host headers, bad JSON and bad parameter types cannot launch MATLAB', async () => {
  let calls = 0;
  await start({ executeMatlab: async () => { calls++; return result; } }, async base => {
    assert.equal((await post(base, request, { Origin: 'https://unrelated.example' })).status, 403);
    const badHostStatus = await new Promise((resolve, reject) => {
      const req = httpRequest(base + '/api/matlab/check', { method: 'POST', headers: { Host: 'unrelated.example', 'Content-Type': 'application/json' } }, response => {
        response.resume(); response.on('end', () => resolve(response.statusCode));
      });
      req.on('error', reject); req.end('{}');
    });
    assert.equal(badHostStatus, 403);
    assert.equal((await post(base, { ...request, parameters: { ...request.parameters, Kp: 'disp(1)' } })).status, 400);
    const invalid = await fetch(base + '/api/matlab/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
    assert.equal(invalid.status, 400);
    assert.equal(calls, 0);
  });
});

test('missing MATLAB and execution errors are reported without a fabricated result', async () => {
  await assert.rejects(executeMatlab('simulate', request, { findExecutable: async () => null }), /not found/);
  await assert.rejects(findMatlabExecutable('/not/a/matlab/executable'), /does not point/);
  await start({ executeMatlab: async () => { throw new Error('Simulink license unavailable'); } }, async base => {
    const response = await post(base, request);
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /license unavailable/);
  });
});

test('only one MATLAB batch operation is admitted at a time', async () => {
  let finish;
  await start({ executeMatlab: () => new Promise(resolve => { finish = () => resolve(result); }) }, async base => {
    const first = post(base, request);
    while (!finish) await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal((await post(base, request)).status, 409);
    finish();
    assert.equal((await first).status, 200);
  });
});

test('batch adapter uses fixed MATLAB function arguments, JSON files and isolated cleanup', async () => {
  let invocation;
  const value = await executeMatlab('simulate', request, {
    findExecutable: async () => '/verified/MATLAB/bin/matlab', root: "/tmp/project's MATLAB lab",
    spawn: (executable, args, options) => {
      invocation = { executable, args, options };
      const child = new EventEmitter();
      child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.kill = () => {};
      const outputMatch = args.at(-1).match(/,'((?:[^']|'')*)'\);$/);
      assert.ok(outputMatch);
      const output = outputMatch[1].replaceAll("''", "'");
      queueMicrotask(async () => {
        try { await writeFile(output, JSON.stringify(result)); child.emit('close', 0); }
        catch (error) { child.emit('error', error); }
      });
      return child;
    },
  });
  assert.deepEqual(value, result);
  assert.equal(invocation.options.shell, false);
  assert.ok(invocation.args.at(-1).startsWith(`addpath('${path.join("/tmp/project's MATLAB lab", 'matlab-simulink').replaceAll("'", "''")}');`));
  assert.match(invocation.args.at(-1), /pendulum_lab_run\('/);
  assert.equal(invocation.executable, '/verified/MATLAB/bin/matlab');
  await assert.rejects(stat(invocation.options.cwd), { code: 'ENOENT' });
});

// Simulate a Windows filesystem lock without requiring Windows or MATLAB.
// This adapter only creates test output; production never substitutes fixtures.
function batchFixture(value, { fail = false } = {}) {
  return (_executable, args) => {
    const child = new EventEmitter();
    child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.kill = () => {};
    queueMicrotask(async () => {
      try {
        if (fail) {
          child.stderr.write('ACTUAL TEST MATLAB ERROR: Simulink license unavailable');
          child.emit('close', 1);
        } else {
          const match = args.at(-1).match(/,'((?:[^']|'')*)'\);$/);
          await writeFile(match[1].replaceAll("''", "'"), JSON.stringify(value));
          child.emit('close', 0);
        }
      } catch (error) { child.emit('error', error); }
    });
    return child;
  };
}

test('locked temporary folder does not reject toolbox results or leave the API busy', async t => {
  const jobs = [];
  const cleanupOptions = [];
  t.after(async () => { for (const job of jobs) await rm(job, { recursive: true, force: true }); });
  const capabilities = { matlabVersion: 'TEST FIXTURE', release: 'TEST FIXTURE', simulink: { installed: true, licensed: true, version: 'fixture' }, controlSystemToolbox: { installed: true, licensed: true, version: 'fixture' } };
  await start({ executeMatlab: (operation, value) => executeMatlab(operation, value, {
    findExecutable: async () => '/verified/MATLAB/bin/matlab',
    spawn: batchFixture(capabilities),
    removeJob: async (job, options) => {
      jobs.push(job);
      cleanupOptions.push(options);
      throw Object.assign(new Error('TEST Windows directory lock'), { code: 'EBUSY' });
    },
  }) }, async base => {
    for (let index = 0; index < 2; index++) {
      const response = await fetch(base + '/api/matlab/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), capabilities);
    }
    assert.equal((await (await fetch(base + '/api/matlab/status')).json()).busy, false);
    assert.equal(jobs.length, 2);
    for (const options of cleanupOptions) assert.deepEqual(options, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });
});

test('a cleanup lock preserves MATLAB failures and rejects invalid MATLAB output', async t => {
  const jobs = [];
  t.after(async () => { for (const job of jobs) await rm(job, { recursive: true, force: true }); });
  const options = {
    findExecutable: async () => '/verified/MATLAB/bin/matlab',
    removeJob: async job => { jobs.push(job); throw Object.assign(new Error('TEST Windows lock'), { code: 'EBUSY' }); },
  };
  await assert.rejects(executeMatlab('simulate', request, { ...options, spawn: batchFixture(null, { fail: true }) }), /MATLAB could not complete the operation.*Simulink license unavailable/);
  await assert.rejects(executeMatlab('simulate', request, { ...options, spawn: batchFixture({ ...result, engine: 'browser' }) }), /not a MATLAB\/Simulink result/);
});
