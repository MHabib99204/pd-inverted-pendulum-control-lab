'use client';

import { useState } from 'react';
import type { Parameters } from '../../lib/simulation';
import { validateMatlabCapabilities, validateMatlabResult, type MatlabCapabilities, type MatlabRequest, type MatlabResult } from '../../lib/matlab-contract';

type Props = { parameters: Parameters; initialState: { theta: number; omega: number }; onReplay: (result: MatlabResult) => void };

async function post(operation: 'check' | 'simulate', input: unknown) {
  if (!['http:', 'https:'].includes(window.location.protocol)) throw new Error('Open this lab through the Windows MATLAB launcher to connect to your installed MATLAB. The standalone HTML has no MATLAB connection.');
  const response = await fetch(`/api/matlab/${operation}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
  if (response.status === 404 || !response.headers.get('content-type')?.includes('application/json')) throw new Error('The MATLAB bridge is not running at this address. Start the Windows launcher and open http://127.0.0.1:8765/ on the same Windows computer as MATLAB.');
  const value = await response.json();
  if (!response.ok) throw new Error(value && typeof value === 'object' && 'error' in value && typeof value.error === 'string' ? value.error : 'The MATLAB operation failed.');
  return value;
}

function ResponsePlot({ result }: { result: MatlabResult }) {
  const maximum = Math.max(.02, ...result.samples.map(s => Math.max(Math.abs(s.theta), Math.abs(s.reference))));
  const points = result.samples.filter((_, index) => index % Math.ceil(result.samples.length / 300) === 0 || index === result.samples.length - 1);
  const line = (key: 'theta' | 'reference') => points.map(s => `${42 + 546 * s.t / result.duration},${82 - 64 * s[key] / maximum}`).join(' ');
  return (
    <svg className="matlab-response" viewBox="0 0 610 185" role="img" aria-label="Angular response logged by MATLAB Simulink">
      <path d="M42 18V151H590M42 82H590" fill="none" stroke="#354762" />
      <polyline points={line('reference')} fill="none" stroke="#ffb35c" strokeWidth="1.5" strokeDasharray="5 4" />
      <polyline points={line('theta')} fill="none" stroke="#5de1c1" strokeWidth="2" />
      <g fill="#aebbd0" fontSize="12"><text x="7" y="25">{maximum.toPrecision(2)}</text><text x="13" y="86">0</text><text x="42" y="171">0 s</text><text x="553" y="171">{result.duration} s</text><text x="218" y="171">θ — angle</text><text x="370" y="171">r — reference</text></g>
    </svg>
  );
}

export default function MatlabPanel({ parameters, initialState, onReplay }: Props) {
  const [busy, setBusy] = useState<'check' | 'simulate' | null>(null);
  const [capabilities, setCapabilities] = useState<MatlabCapabilities | null>(null);
  const [result, setResult] = useState<MatlabResult | null>(null);
  const [error, setError] = useState('');
  const run = async (operation: 'check' | 'simulate') => {
    if (busy) return;
    setBusy(operation); setError('');
    try {
      if (operation === 'check') setCapabilities(validateMatlabCapabilities(await post('check', {})));
      else {
        setResult(null);
        const { g, L, m, Kp, Kd, reference, disturbance } = parameters;
        const request: MatlabRequest = { schemaVersion: 1, parameters: { g, L, m, Kp, Kd, reference, disturbance }, initialState: { ...initialState }, duration: 10, sampleTime: .01 };
        setResult(validateMatlabResult(await post('simulate', request)));
      }
    } catch (value) { setError(value instanceof Error ? value.message : 'MATLAB connection failed.'); }
    finally { setBusy(null); }
  };
  return (
    <section className="matlab-panel" aria-labelledby="matlab-panel-title">
      <div className="matlab-heading"><div><span className="eyebrow">Connect your installed MATLAB</span><h3 id="matlab-panel-title">MATLAB / Simulink</h3></div><span className="matlab-source-tag">Windows local bridge</span></div>
      <p>Run the Simulink model from the current angle, angular velocity, and parameters. Each run covers 10 seconds with a constant reference and held disturbance; it does not include later mouse movements or force pulses.</p>
      <p>Initial state now: θ = {initialState.theta.toFixed(4)} rad · θ̇ = {initialState.omega.toFixed(4)} rad/s. For a clear first test, pause the animation and press Reset before running Simulink.</p>
      <div className="matlab-actions"><button type="button" disabled={busy !== null} onClick={() => run('check')}>Check MATLAB &amp; toolboxes</button><button type="button" className="primary-action" disabled={busy !== null} onClick={() => run('simulate')}>Run Simulink</button></div>
      <p className="matlab-progress" role="status">{busy ? `${busy === 'check' ? 'Checking MATLAB and licenses' : 'Running the Simulink model'}… MATLAB startup may take a minute.` : capabilities ? `MATLAB ${capabilities.release} · Simulink ${capabilities.simulink.installed && capabilities.simulink.licensed ? 'available' : 'unavailable'} · Control System Toolbox ${capabilities.controlSystemToolbox.installed && capabilities.controlSystemToolbox.licensed ? 'available' : 'unavailable (needed for later analysis tools)'}` : 'Connection is not checked. Use the Windows launcher on the computer where MATLAB is installed.'}</p>
      {error && <p className="matlab-error" role="alert">{error}</p>}
      {result && <div className="matlab-result">
        <h4>MATLAB/Simulink result · {result.release}</h4>
        <p>Initial θ = {result.initialState.theta.toFixed(4)} rad · θ̇ = {result.initialState.omega.toFixed(4)} rad/s · Kp = {result.parameters.Kp} · Kd = {result.parameters.Kd}</p>
        <ResponsePlot result={result} />
        <button type="button" disabled={busy !== null} onClick={() => onReplay(result)}>Replay MATLAB result in animation</button>
        <p>Replay uses the logged MATLAB states and force. Changing physical parameters, dragging, or applying a pulse returns to the browser simulation.</p>
      </div>}
    </section>
  );
}
