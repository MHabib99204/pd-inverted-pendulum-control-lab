export type Parameters = { g: number; L: number; m: number; Kp: number; Kd: number; reference: number; disturbance: number; speed: number };
export type SimulationState = {
  t: number; theta: number; omega: number; running: boolean; pulse: number;
  pulseEndsAt: number; accumulator: number; appliedReference: number;
  history: Array<{ t: number; theta: number; omega: number; r: number; u: number }>;
};

// Between reference steps, r_dot = 0. The ideal derivative impulse is applied
// separately below; it cannot be represented as a finite instantaneous force.
export const controller = (theta: number, omega: number, q: Parameters) =>
  q.Kp * (q.reference - theta) - q.Kd * omega;

export function integrateState(s: SimulationState, q: Parameters, dt: number) {
  // Integrating theta_ddot = ... - Kd*r_dot/(m*L) across a reference jump
  // gives this exact velocity jump, independent of render rate or time step.
  s.omega -= q.Kd * (q.reference - s.appliedReference) / (q.m * q.L);
  s.appliedReference = q.reference;

  const external = q.disturbance + (s.t < s.pulseEndsAt ? s.pulse : 0);
  const derivatives = (theta: number, omega: number) => ({
    thetaDot: omega,
    omegaDot: (q.g / q.L) * theta - (controller(theta, omega, q) + external) / (q.m * q.L),
  });
  const k1 = derivatives(s.theta, s.omega);
  const k2 = derivatives(s.theta + 0.5 * dt * k1.thetaDot, s.omega + 0.5 * dt * k1.omegaDot);
  const k3 = derivatives(s.theta + 0.5 * dt * k2.thetaDot, s.omega + 0.5 * dt * k2.omegaDot);
  const k4 = derivatives(s.theta + dt * k3.thetaDot, s.omega + dt * k3.omegaDot);
  s.theta += dt * (k1.thetaDot + 2 * k2.thetaDot + 2 * k3.thetaDot + k4.thetaDot) / 6;
  s.omega += dt * (k1.omegaDot + 2 * k2.omegaDot + 2 * k3.omegaDot + k4.omegaDot) / 6;
  s.t += dt;
}
