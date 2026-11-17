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

function validateParameters(value: unknown): MatlabParameters {
  const q = object(value);
  return {
      g: number(q.g, 'g', 1, 20), L: number(q.L, 'L', .25, 2.5), m: number(q.m, 'm', .2, 5),
      Kp: number(q.Kp, 'Kp', -60, 20), Kd: number(q.Kd, 'Kd', -15, 8),
      reference: number(q.reference, 'reference', -.3, .3), disturbance: number(q.disturbance, 'disturbance', -8, 8),
  };
}

export function validateMatlabRequest(value: unknown): MatlabRequest {
  const root = object(value);
  if (root.schemaVersion !== 1) throw new Error('Unsupported MATLAB request format.');
  const state = object(root.initialState);
  return {
    schemaVersion: 1, parameters: validateParameters(root.parameters),
    initialState: { theta: number(state.theta, 'initial angle', -1000, 1000), omega: number(state.omega, 'initial angular velocity', -1000, 1000) },
    duration: number(root.duration, 'duration', .25, 20), sampleTime: number(root.sampleTime, 'sample interval', .005, .05),
  };
}

export const ANALYSIS_KINDS = ['bode', 'nyquist', 'root-locus', 'routh'] as const;
export type AnalysisKind = typeof ANALYSIS_KINDS[number];
export type MatlabAnalysisRequest = {
  schemaVersion: 1; parameters: MatlabParameters; analysis: AnalysisKind;
  frequency: { min: number; max: number }; gainMax: number;
};
export type RouthResult = {
  coefficients: number[]; rows: number[][]; firstColumn: number[];
  signChanges: number; rightHalfPlanePoles: number; imaginaryAxisPoles: number;
  status: 'stable' | 'marginal' | 'unstable'; notes: string[];
};
export type MatlabAnalysis = MatlabAnalysisRequest & {
  engine: 'MATLAB'; release: string; title: string; axisDescription: string;
  transferFunctions: { plant: string; controller: string; loop: string; closedLoop: string };
  poles: Array<{ real: number; imag: number }>; routh: RouthResult;
  image?: { mime: 'image/png'; base64: string };
};

export function validateMatlabAnalysisRequest(value: unknown): MatlabAnalysisRequest {
  const root = object(value), frequency = object(root.frequency);
  if (root.schemaVersion !== 1 || !ANALYSIS_KINDS.includes(root.analysis as AnalysisKind)) throw new Error('Unsupported MATLAB analysis.');
  const min = number(frequency.min, 'minimum frequency', 1e-6, 1e6);
  const max = number(frequency.max, 'maximum frequency', 1e-6, 1e6);
  if (min >= max) throw new Error('The maximum frequency must exceed the minimum frequency.');
  return { schemaVersion: 1, parameters: validateParameters(root.parameters), analysis: root.analysis as AnalysisKind, frequency: { min, max }, gainMax: number(root.gainMax, 'maximum gain multiplier', 1, 10000) };
}

export function validateMatlabAnalysis(value: unknown): MatlabAnalysis {
  const root = object(value), request = validateMatlabAnalysisRequest(root);
  const text = (value: unknown) => {
    if (typeof value !== 'string' || value.length > 3000) throw new Error('Invalid MATLAB analysis text.');
    return value;
  };
  if (root.engine !== 'MATLAB') throw new Error('The response is not a MATLAB analysis.');
  const tf = object(root.transferFunctions), rh = object(root.routh);
  const vector = (value: unknown, length: number) => {
    if (!Array.isArray(value) || value.length !== length) throw new Error('Invalid Routh–Hurwitz array.');
    return value.map(x => number(x, 'Routh coefficient', -1e100, 1e100));
  };
  if (!Array.isArray(rh.rows) || rh.rows.length !== 3 || !Array.isArray(rh.notes) || rh.notes.length > 12) throw new Error('Invalid Routh–Hurwitz result.');
  if (!['stable', 'marginal', 'unstable'].includes(String(rh.status))) throw new Error('Invalid stability classification.');
  const count = (value: unknown) => {
    const n = number(value, 'pole count', 0, 2);
    if (!Number.isInteger(n)) throw new Error('Pole counts must be integers.');
    return n;
  };
  const rows = rh.rows.map(row => vector(row, 2)), firstColumn = vector(rh.firstColumn, 3);
  if (firstColumn.some((x, i) => x !== rows[i][0])) throw new Error('Routh first column does not match its table.');
  const routh: RouthResult = { coefficients: vector(rh.coefficients, 3), rows, firstColumn, signChanges: count(rh.signChanges), rightHalfPlanePoles: count(rh.rightHalfPlanePoles), imaginaryAxisPoles: count(rh.imaginaryAxisPoles), status: rh.status as RouthResult['status'], notes: rh.notes.map(text) };
  if (routh.signChanges !== routh.rightHalfPlanePoles || routh.rightHalfPlanePoles + routh.imaginaryAxisPoles > 2) throw new Error('Inconsistent Routh pole counts.');
  if (routh.status === 'stable' && (routh.rightHalfPlanePoles || routh.imaginaryAxisPoles)) throw new Error('Stability classification contradicts the returned pole counts.');
  if (!Array.isArray(root.poles) || root.poles.length !== 2) throw new Error('Invalid closed-loop poles.');
  const poles = root.poles.map(value => { const p = object(value); return { real: number(p.real, 'pole real part', -1e100, 1e100), imag: number(p.imag, 'pole imaginary part', -1e100, 1e100) }; });
  let image: MatlabAnalysis['image'];
  if (request.analysis !== 'routh') {
    const raw = object(root.image);
    if (raw.mime !== 'image/png' || typeof raw.base64 !== 'string' || raw.base64.length > 1_800_000 || !/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(raw.base64)) throw new Error('Invalid MATLAB plot image.');
    image = { mime: 'image/png', base64: raw.base64 };
  }
  return { ...request, engine: 'MATLAB', release: text(root.release), title: text(root.title), axisDescription: text(root.axisDescription), transferFunctions: { plant: text(tf.plant), controller: text(tf.controller), loop: text(tf.loop), closedLoop: text(tf.closedLoop) }, poles, routh, ...(image ? { image } : {}) };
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

export type MatlabOperation = 'check' | 'simulate' | 'analyze';
export type MatlabParameterSource = 'current' | 'last-simulation';
type OnlineJobMetadata = {
  schemaVersion: 1; workflow: 'matlab-online'; jobId: string; createdAt: string;
  parameterSource: MatlabParameterSource;
};
export type MatlabOnlineJob = OnlineJobMetadata & (
  { operation: 'check'; request: Record<string, never> } |
  { operation: 'simulate'; request: MatlabRequest } |
  { operation: 'analyze'; request: MatlabAnalysisRequest }
);
export type MatlabOnlineResponse = {
  schemaVersion: 1; workflow: 'matlab-online'; job: MatlabOnlineJob;
  result: MatlabCapabilities | MatlabResult | MatlabAnalysis;
};
export const MAX_ONLINE_RESULT_BYTES = 2_500_000;

export function validateMatlabOnlineJob(value: unknown): MatlabOnlineJob {
  const root = object(value);
  if (root.schemaVersion !== 1 || root.workflow !== 'matlab-online') throw new Error('This is not a MATLAB Online lab job.');
  if (typeof root.jobId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(root.jobId)) throw new Error('Invalid MATLAB Online job ID.');
  if (typeof root.createdAt !== 'string' || root.createdAt.length > 40 || !Number.isFinite(Date.parse(root.createdAt))) throw new Error('Invalid job creation time.');
  if (root.parameterSource !== 'current' && root.parameterSource !== 'last-simulation') throw new Error('Invalid analysis parameter source.');
  const metadata: OnlineJobMetadata = { schemaVersion: 1, workflow: 'matlab-online', jobId: root.jobId, createdAt: root.createdAt, parameterSource: root.parameterSource };
  if (root.operation === 'check') { object(root.request); return { ...metadata, operation: 'check', request: {} }; }
  if (root.operation === 'simulate') return { ...metadata, operation: 'simulate', request: validateMatlabRequest(root.request) };
  if (root.operation === 'analyze') return { ...metadata, operation: 'analyze', request: validateMatlabAnalysisRequest(root.request) };
  throw new Error('Unsupported MATLAB Online operation.');
}

export function makeMatlabOnlineJob(operation: MatlabOperation, request: unknown, parameterSource: MatlabParameterSource): MatlabOnlineJob {
  return validateMatlabOnlineJob({ schemaVersion: 1, workflow: 'matlab-online', jobId: crypto.randomUUID(), createdAt: new Date().toISOString(), operation, request, parameterSource });
}

export function validateMatlabOnlineResponse(value: unknown): MatlabOnlineResponse {
  const root = object(value);
  if (root.schemaVersion !== 1 || root.workflow !== 'matlab-online' || !root.job || !('result' in root)) throw new Error('Choose the .result.json file produced by pendulum_lab_online, not the job file.');
  const job = validateMatlabOnlineJob(root.job);
  let result: MatlabOnlineResponse['result'];
  let returnedRequest: MatlabRequest | MatlabAnalysisRequest | undefined;
  if (job.operation === 'check') result = validateMatlabCapabilities(root.result);
  else if (job.operation === 'simulate') {
    result = validateMatlabResult(root.result);
    returnedRequest = validateMatlabRequest(result);
  } else {
    result = validateMatlabAnalysis(root.result);
    returnedRequest = validateMatlabAnalysisRequest(result);
  }
  if (returnedRequest && JSON.stringify(returnedRequest) !== JSON.stringify(job.request)) throw new Error('The returned MATLAB result does not match its captured job settings.');
  return { schemaVersion: 1, workflow: 'matlab-online', job, result };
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
