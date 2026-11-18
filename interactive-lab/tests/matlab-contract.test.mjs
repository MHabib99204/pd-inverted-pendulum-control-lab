import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMatlabRequest, validateMatlabResult, sampleMatlabResult } from '../lib/matlab-contract.ts';

export const request = { schemaVersion: 1, parameters: { m: 1, L: 1, g: 9.81, Kp: -19.62, Kd: -4, reference: 0, disturbance: 0 }, initialState: { theta: .1, omega: 0 }, duration: 1, sampleTime: .01 };
const result = () => ({ ...request, engine: 'MATLAB/Simulink', release: 'test fixture', model: 'fixture.slx', samples: [
  { t: 0, theta: .1, omega: 0, control: 1.962, reference: 0, disturbance: 0 },
  { t: .25, theta: .06, omega: -.1, control: .7, reference: 0, disturbance: 0 },
  { t: 1, theta: .01, omega: -.02, control: .1, reference: 0, disturbance: 0 },
] });

test('MATLAB requests reject invalid parameters and executable text', () => {
  assert.deepEqual(validateMatlabRequest(request), request);
  for (const value of ['system("bad")', null, Infinity, NaN, -1]) assert.throws(() => validateMatlabRequest({ ...request, parameters: { ...request.parameters, m: value } }));
  assert.throws(() => validateMatlabRequest({ ...request, duration: 100000 }));
});

test('MATLAB results reject incomplete, unordered, nonfinite and wrongly sourced data', () => {
  assert.equal(validateMatlabResult(result()).samples.length, 3);
  for (const change of [
    r => { r.engine = 'browser'; }, r => { r.samples.pop(); },
    r => { r.samples[1].t = 0; }, r => { r.samples[1].theta = Infinity; },
    r => { r.samples[0].omega = .5; }, r => { r.samples[1].reference = .1; },
  ]) { const r = result(); change(r); assert.throws(() => validateMatlabResult(r)); }
});

test('replay interpolates the returned nonuniform samples and preserves logged force', () => {
  const r = validateMatlabResult(result());
  const s = sampleMatlabResult(r, .125);
  assert.equal(s.theta, .08);
  assert.ok(Math.abs(s.control - 1.331) < 1e-12);
  assert.equal(s.omega, -.05);
  assert.deepEqual(sampleMatlabResult(r, -1), r.samples[0]);
  assert.deepEqual(sampleMatlabResult(r, 3), r.samples[2]);
});
