import assert from 'node:assert/strict';
import test from 'node:test';
import { integrateState } from '../lib/simulation.ts';

const defaults = { g: 9.81, L: 1, m: 1, Kp: -19.62, Kd: -4, reference: 0, disturbance: 0, speed: 1 };
const dt = 1 / 240;
const frequency = Math.sqrt(9.81 - 4);
const state = (theta = 0, omega = 0, reference = 0) => ({
  t: 0, theta, omega, appliedReference: reference, running: true,
  pulse: 0, pulseEndsAt: 0, accumulator: 0, history: [],
});
const close = (actual, expected, tolerance = 1e-8) => assert.ok(
  Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`,
);
// The documented ideal PD transfer function is (4s + 19.62)/(s² + 4s + 9.81).
const referenceResponse = (time, amplitude) => 2 * amplitude * (
  1 - Math.exp(-2 * time) * Math.cos(frequency * time)
);

test('zero-reference regulation agrees with the analytical solution over 10 seconds', () => {
  const s = state(.1);
  for (let i = 0; i < 2400; i++) {
    integrateState(s, defaults, dt);
    close(s.theta, .1 * Math.exp(-2 * s.t) * (Math.cos(frequency * s.t) + 2 / frequency * Math.sin(frequency * s.t)));
    close(s.omega, -.981 / frequency * Math.exp(-2 * s.t) * Math.sin(frequency * s.t));
  }
});

for (const amplitude of [.1, -.1]) {
  test(`reference step ${amplitude} matches ideal derivative-on-error PD, with no repeated kick`, () => {
    const s = state();
    const q = { ...defaults, reference: amplitude };
    for (let i = 0; i < 240; i++) {
      integrateState(s, q, dt);
      close(s.theta, referenceResponse(s.t, amplitude));
    }
  });
}

test('a second reference change adds the correct response to an already moving state', () => {
  const s = state();
  const q = { ...defaults, reference: .1 };
  for (let i = 0; i < 120; i++) integrateState(s, q, dt);
  q.reference = -.05;
  for (let i = 0; i < 120; i++) {
    integrateState(s, q, dt);
    close(s.theta, referenceResponse(s.t, .1) + referenceResponse(s.t - .5, -.15));
  }
});

test('the reference kick uses the selected mass, length and derivative gain', () => {
  const s = state();
  const q = { ...defaults, m: 2, L: .5, Kd: -6, reference: .1 };
  integrateState(s, q, 1e-9);
  close(s.omega, .6, 1e-7);
});

test('initializing/resetting at an existing reference does not create a reference step', () => {
  const s = state(.1, 0, .1);
  integrateState(s, { ...defaults, reference: .1 }, dt);
  assert.ok(Math.abs(s.omega) < .01);
});

test('the step response is independent of the integration interval', () => {
  for (const interval of [1 / 120, 1 / 240, 1 / 480]) {
    const s = state();
    for (let i = 0; i < Math.round(.5 / interval); i++) integrateState(s, { ...defaults, reference: .1 }, interval);
    close(s.theta, referenceResponse(.5, .1));
  }
});
