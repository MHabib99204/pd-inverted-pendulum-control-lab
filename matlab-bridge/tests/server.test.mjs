import test from 'node:test';
import assert from 'node:assert/strict';
import { once, EventEmitter } from 'node:events';
import { request as httpRequest } from 'node:http';
import { PassThrough } from 'node:stream';
import { stat, writeFile } from 'node:fs/promises';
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
