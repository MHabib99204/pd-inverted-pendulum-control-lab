import type { Parameters } from './simulation';

export type MatlabParameters = Omit<Parameters, 'speed'>;
export type MatlabRequest = {
  schemaVersion: 1; parameters: MatlabParameters;
  initialState: { theta: number; omega: number }; duration: number; sampleTime: number;
};
export type MatlabSample = { t: number; theta: number; omega: number; control: number; reference: number; disturbance: number };
export type MatlabResult = {
  schemaVersion: 1; engine: 'MATLAB/Simulink'; release: string; model: string;
  parameters: MatlabParameters; initialState: { theta: number; omega: number };
  duration: number; sampleTime: number; samples: MatlabSample[];
};
export type MatlabCapabilities = {
  matlabVersion: string; release: string;
  simulink: { installed: boolean; licensed: boolean; version: string };
  controlSystemToolbox: { installed: boolean; licensed: boolean; version: string };
};

const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a JSON object.');
  return value as Record<string, unknown>;
};
const number = (value: unknown, name: string, min: number, max: number) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error(`${name} must be a finite number between ${min} and ${max}.`);
  return value;
};

export function validateMatlabRequest(value: unknown): MatlabRequest {
  const root = object(value);
  if (root.schemaVersion !== 1) throw new Error('Unsupported MATLAB request format.');
  const q = object(root.parameters);
  const state = object(root.initialState);
  return {
    schemaVersion: 1,
    parameters: {
      g: number(q.g, 'g', 1, 20), L: number(q.L, 'L', .25, 2.5), m: number(q.m, 'm', .2, 5),
      Kp: number(q.Kp, 'Kp', -60, 20), Kd: number(q.Kd, 'Kd', -15, 8),
      reference: number(q.reference, 'reference', -.3, .3), disturbance: number(q.disturbance, 'disturbance', -8, 8),
    },
    initialState: { theta: number(state.theta, 'initial angle', -1000, 1000), omega: number(state.omega, 'initial angular velocity', -1000, 1000) },
    duration: number(root.duration, 'duration', .25, 20), sampleTime: number(root.sampleTime, 'sample interval', .005, .05),
  };
}

export function validateMatlabResult(value: unknown): MatlabResult {
  const root = object(value);
  const request = validateMatlabRequest(root);
  if (root.engine !== 'MATLAB/Simulink' || typeof root.release !== 'string' || typeof root.model !== 'string') throw new Error('The response is not a MATLAB/Simulink result.');
  if (!Array.isArray(root.samples) || root.samples.length < 2 || root.samples.length > 4002) throw new Error('Invalid MATLAB response samples.');
  let previous = -1;
  const samples = root.samples.map((value, index) => {
    const s = object(value);
    const t = number(s.t, 'sample time', 0, request.duration + 1e-6);
    if (t <= previous || (index === 0 && t !== 0)) throw new Error('MATLAB sample times must start at zero and increase.');
    previous = t;
    return { t, theta: number(s.theta, 'theta', -1e100, 1e100), omega: number(s.omega, 'omega', -1e100, 1e100), control: number(s.control, 'control', -1e100, 1e100), reference: number(s.reference, 'sample reference', -.3, .3), disturbance: number(s.disturbance, 'sample disturbance', -8, 8) };
  });
  if (Math.abs(samples[samples.length - 1].t - request.duration) > 1e-6) throw new Error('The MATLAB response is incomplete.');
  if (Math.abs(samples[0].theta - request.initialState.theta) > 1e-8 || Math.abs(samples[0].omega - request.initialState.omega) > 1e-8) throw new Error('MATLAB did not return the requested initial state.');
  if (samples.some(s => Math.abs(s.reference - request.parameters.reference) > 1e-8 || Math.abs(s.disturbance - request.parameters.disturbance) > 1e-8)) throw new Error('MATLAB did not return the requested constant inputs.');
  return { ...request, engine: 'MATLAB/Simulink', release: root.release, model: root.model, samples };
}

export function validateMatlabCapabilities(value: unknown): MatlabCapabilities {
  const root = object(value);
  if (typeof root.matlabVersion !== 'string' || typeof root.release !== 'string') throw new Error('Invalid MATLAB capability response.');
  const product = (value: unknown) => {
    const item = object(value);
    if (typeof item.installed !== 'boolean' || typeof item.licensed !== 'boolean' || typeof item.version !== 'string') throw new Error('Invalid MATLAB toolbox response.');
    return { installed: item.installed, licensed: item.licensed, version: item.version };
  };
  return { matlabVersion: root.matlabVersion, release: root.release, simulink: product(root.simulink), controlSystemToolbox: product(root.controlSystemToolbox) };
}

export function sampleMatlabResult(result: MatlabResult, time: number): MatlabSample {
  const samples = result.samples;
  const t = Math.min(result.duration, Math.max(0, time));
  if (t === 0) return { ...samples[0] };
  if (t === result.duration) return { ...samples[samples.length - 1] };
  let low = 0, high = samples.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >>> 1;
    if (samples[middle].t <= t) low = middle; else high = middle;
  }
  const a = samples[low], b = samples[high];
  const fraction = (t - a.t) / (b.t - a.t);
  const mix = (x: number, y: number) => x + fraction * (y - x);
  return { t, theta: mix(a.theta, b.theta), omega: mix(a.omega, b.omega), control: mix(a.control, b.control), reference: mix(a.reference, b.reference), disturbance: mix(a.disturbance, b.disturbance) };
}
