import test from 'node:test';
import assert from 'node:assert/strict';
import { ANALYSIS_KINDS, validateMatlabAnalysisRequest, validateMatlabAnalysis } from '../lib/matlab-contract.ts';

const request = { schemaVersion: 1, analysis: 'routh', parameters: { m: 1, L: 1, g: 9.81, Kp: -19.62, Kd: -4, reference: 0, disturbance: 0 }, frequency: { min: .01, max: 1000 }, gainMax: 10 };
const result = () => ({ ...request, engine: 'MATLAB', release: 'TEST FIXTURE', title: 'Routh-Hurwitz table', axisDescription: 'First column',
  transferFunctions: { plant: 'G', controller: 'C', loop: 'L', closedLoop: 'T' }, poles: [{ real: -2, imag: 2.41 }, { real: -2, imag: -2.41 }],
  routh: { coefficients: [1, 4, 9.81], rows: [[1, 9.81], [4, 0], [9.81, 0]], firstColumn: [1, 4, 9.81], signChanges: 0, rightHalfPlanePoles: 0, imaginaryAxisPoles: 0, status: 'stable', notes: ['TEST FIXTURE ONLY'] } });
// Only validates image transport. Not a MATLAB-generated plot.
const image = { mime: 'image/png', base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lU8AAAAASUVORK5CYII=' };

test('all analyses accept independent requests without time simulation or derivative gain', () => {
  for (const analysis of ANALYSIS_KINDS) {
    const value = { ...request, analysis, parameters: { ...request.parameters, Kd: 0 } };
    assert.deepEqual(validateMatlabAnalysisRequest(value), value);
  }
});

test('analysis ranges and operation names are validated before MATLAB launch', () => {
  for (const change of [ { analysis: 'system' }, { frequency: { min: 0, max: 100 } }, { frequency: { min: 1, max: 1 } }, { frequency: { min: 10, max: 1 } }, { gainMax: Infinity }, { gainMax: .5 } ]) {
    assert.throws(() => validateMatlabAnalysisRequest({ ...request, ...change }));
  }
});

test('MATLAB tables preserve rows and plots require a valid PNG payload', () => {
  assert.deepEqual(validateMatlabAnalysis(result()), result());
  for (const analysis of ['bode', 'nyquist', 'root-locus']) {
    assert.deepEqual(validateMatlabAnalysis({ ...result(), analysis, image }).image, image);
    assert.throws(() => validateMatlabAnalysis({ ...result(), analysis }));
    assert.throws(() => validateMatlabAnalysis({ ...result(), analysis, image: { mime: 'image/png', base64: '<svg/>' } }));
  }
});

test('incomplete and contradictory engineering results are rejected', () => {
  for (const change of [
    r => { r.engine = 'browser'; }, r => { r.poles.pop(); },
    r => { r.routh.rows[1][0] = 0; }, r => { r.routh.rows[0][1] = Infinity; },
    r => { r.routh.rightHalfPlanePoles = 1; }, r => { r.routh.imaginaryAxisPoles = 2; },
    r => { r.routh.signChanges = .5; },
  ]) { const r = result(); change(r); assert.throws(() => validateMatlabAnalysis(r)); }
});
