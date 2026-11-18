import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMatlabOnlineJob, validateMatlabOnlineJob, validateMatlabOnlineResponse } from '../lib/matlab-contract.ts';

const parameters = { m: 1, L: 1, g: 9.81, Kp: -19.62, Kd: -4, reference: 0, disturbance: 0 };
const simulation = { schemaVersion: 1, parameters, initialState: { theta: .1, omega: 0 }, duration: 1, sampleTime: .01 };
const simulated = { ...simulation, engine: 'MATLAB/Simulink', release: 'TEST FIXTURE', model: 'TEST FIXTURE', samples: [{ t: 0, theta: .1, omega: 0, control: 1.962, reference: 0, disturbance: 0 }, { t: 1, theta: .01, omega: -.02, control: .1, reference: 0, disturbance: 0 }] };
const capability = { matlabVersion: 'TEST FIXTURE', release: 'TEST FIXTURE', simulink: { installed: true, licensed: true, version: 'fixture' }, controlSystemToolbox: { installed: false, licensed: false, version: '' } };
const response = (job, result) => ({ schemaVersion: 1, workflow: 'matlab-online', job, result });

test('Online jobs capture settings immutably and can be reloaded without pending browser state', () => {
  const source = structuredClone(simulation);
  const job = makeMatlabOnlineJob('simulate', source, 'current');
  source.parameters.g = 12;
  assert.equal(job.request.parameters.g, 9.81);
  const loaded = validateMatlabOnlineResponse(JSON.parse(JSON.stringify(response(job, simulated))));
  assert.deepEqual(loaded.job, job);
  assert.deepEqual(loaded.result, simulated);
});

test('Online check results preserve actual product availability', () => {
  const job = makeMatlabOnlineJob('check', {}, 'current');
  assert.deepEqual(validateMatlabOnlineResponse(response(job, capability)).result, capability);
});

test('Online jobs reject executable operations, path-like IDs and invalid numerical settings', () => {
  const job = makeMatlabOnlineJob('simulate', simulation, 'current');
  for (const changes of [{ operation: 'system' }, { jobId: '../overwrite' }, { parameterSource: 'unknown' }, { workflow: 'desktop' }, { createdAt: 'invalid' }, { request: { ...simulation, parameters: { ...parameters, m: -1 } } }]) {
    assert.throws(() => validateMatlabOnlineJob({ ...job, ...changes }));
  }
});

test('Online imports reject job files, malformed results and mismatched captured states', () => {
  const job = makeMatlabOnlineJob('simulate', simulation, 'current');
  assert.throws(() => validateMatlabOnlineResponse(job), /result.json/);
  assert.throws(() => validateMatlabOnlineResponse(response(job, { ...simulated, engine: 'browser' })));
  assert.throws(() => validateMatlabOnlineResponse(response(job, { ...simulated, parameters: { ...parameters, g: 12 } })), /does not match/);
  assert.throws(() => validateMatlabOnlineResponse(response({ ...job, request: { ...simulation, initialState: { theta: .2, omega: 0 } } }, simulated)), /does not match/);
});

test('Online analysis snapshots preserve last-simulation gains and reject result-range mismatches', () => {
  const request = { schemaVersion: 1, parameters, analysis: 'routh', frequency: { min: .01, max: 1000 }, gainMax: 10 };
  const job = makeMatlabOnlineJob('analyze', request, 'last-simulation');
  const result = { ...request, engine: 'MATLAB', release: 'TEST FIXTURE', title: 'Routh', axisDescription: 'TEST FIXTURE', transferFunctions: { plant: 'G', controller: 'C', loop: 'L', closedLoop: 'T' }, poles: [{ real: -2, imag: 2.41 }, { real: -2, imag: -2.41 }], routh: { coefficients: [1, 4, 9.81], rows: [[1, 9.81], [4, 0], [9.81, 0]], firstColumn: [1, 4, 9.81], signChanges: 0, rightHalfPlanePoles: 0, imaginaryAxisPoles: 0, status: 'stable', notes: [] } };
  assert.equal(validateMatlabOnlineResponse(response(job, result)).job.parameterSource, 'last-simulation');
  assert.throws(() => validateMatlabOnlineResponse(response(job, { ...result, gainMax: 20 })), /does not match/);
});
