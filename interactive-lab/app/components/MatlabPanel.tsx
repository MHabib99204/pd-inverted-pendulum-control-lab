'use client';

import { useState } from 'react';
import type { Parameters } from '../../lib/simulation';
import { validateMatlabAnalysis, validateMatlabAnalysisRequest, validateMatlabCapabilities, validateMatlabResult, type AnalysisKind, type MatlabAnalysis, type MatlabCapabilities, type MatlabRequest, type MatlabResult } from '../../lib/matlab-contract';
import MatlabAnalysisView from './MatlabAnalysisView';

type Props = { parameters: Parameters; initialState: { theta: number; omega: number }; onReplay: (result: MatlabResult) => void };

async function post(operation: 'check' | 'simulate' | 'analyze', input: unknown) {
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
  const [busy, setBusy] = useState<'check' | 'simulate' | AnalysisKind | null>(null);
  const [capabilities, setCapabilities] = useState<MatlabCapabilities | null>(null);
  const [result, setResult] = useState<MatlabResult | null>(null);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<{ data: MatlabAnalysis; sourceLabel: string } | null>(null);
  const [analysisTarget, setAnalysisTarget] = useState<'current' | 'simulation'>('current');
  const [frequencyMin, setFrequencyMin] = useState('0.01');
  const [frequencyMax, setFrequencyMax] = useState('1000');
  const [gainMax, setGainMax] = useState('10');
  const run = async (operation: 'check' | 'simulate' | AnalysisKind) => {
    if (busy) return;
    setBusy(operation); setError('');
    try {
      if (operation === 'check') setCapabilities(validateMatlabCapabilities(await post('check', {})));
      else if (operation === 'simulate') {
        setResult(null); setAnalysisTarget('current');
        const { g, L, m, Kp, Kd, reference, disturbance } = parameters;
        const request: MatlabRequest = { schemaVersion: 1, parameters: { g, L, m, Kp, Kd, reference, disturbance }, initialState: { ...initialState }, duration: 10, sampleTime: .01 };
        setResult(validateMatlabResult(await post('simulate', request)));
      } else {
        setAnalysis(null);
        const q = analysisTarget === 'simulation' && result ? result.parameters : parameters;
        const { g, L, m, Kp, Kd, reference, disturbance } = q;
        const frequencyPlot = operation === 'bode' || operation === 'nyquist';
        const request = validateMatlabAnalysisRequest({ schemaVersion: 1, analysis: operation, parameters: { g, L, m, Kp, Kd, reference, disturbance }, frequency: frequencyPlot ? { min: Number(frequencyMin), max: Number(frequencyMax) } : { min: .01, max: 1000 }, gainMax: operation === 'root-locus' ? Number(gainMax) : 10 });
        const sourceLabel = analysisTarget === 'simulation' && result ? 'Last Simulink run settings' : 'Current settings when requested';
        setAnalysis({ data: validateMatlabAnalysis(await post('analyze', request)), sourceLabel });
      }
    } catch (value) { setError(value instanceof Error ? value.message : 'MATLAB connection failed.'); }
    finally { setBusy(null); }
  };
  return (
    <section className="matlab-panel" aria-labelledby="matlab-panel-title">
      <div className="matlab-heading"><div><span className="eyebrow">Connect your installed MATLAB</span><h3 id="matlab-panel-title">MATLAB / Simulink</h3></div><span className="matlab-source-tag">Windows local bridge</span></div>
      <p>Choose a time simulation or an independent MATLAB analysis. Bode, Nyquist, root locus and the Routh–Hurwitz table do not require running Simulink first.</p>
      <p>Simulink runs cover 10 seconds from the current state with a constant reference and held disturbance; they do not include later mouse movements or force pulses.</p>
      <p>Initial state now: θ = {initialState.theta.toFixed(4)} rad · θ̇ = {initialState.omega.toFixed(4)} rad/s. For a clear first test, pause the animation and press Reset before running Simulink.</p>
      <div className="matlab-actions"><button type="button" disabled={busy !== null} onClick={() => run('check')}>Check MATLAB &amp; toolboxes</button><button type="button" className="primary-action" disabled={busy !== null} onClick={() => run('simulate')}>Run Simulink</button></div>
      <fieldset className="matlab-analysis-controls" disabled={busy !== null}><legend>MATLAB analysis · no simulation needed</legend>
        <label className="analysis-target">Analyze <select aria-label="Analysis parameter source" value={analysisTarget} onChange={event => setAnalysisTarget(event.target.value as 'current' | 'simulation')}><option value="current">Current app settings</option><option value="simulation" disabled={!result}>Last Simulink run settings</option></select></label>
        <div className="analysis-range"><label>ω min (rad/s)<input type="number" min="0.000001" max="1000000" step="any" value={frequencyMin} onChange={event => setFrequencyMin(event.target.value)} /></label><label>ω max (rad/s)<input type="number" min="0.000001" max="1000000" step="any" value={frequencyMax} onChange={event => setFrequencyMax(event.target.value)} /></label><label>Root-locus α max<input type="number" min="1" max="10000" step="any" value={gainMax} onChange={event => setGainMax(event.target.value)} /></label></div>
        <div className="analysis-option-buttons"><button type="button" onClick={() => run('bode')}>Bode gain / phase</button><button type="button" onClick={() => run('nyquist')}>Plot Nyquist</button><button type="button" onClick={() => run('root-locus')}>Plot root locus</button><button type="button" onClick={() => run('routh')}>Routh–Hurwitz table</button></div>
        <p>Frequency range applies to Bode/Nyquist. Root locus varies the multiplier α on the selected PD controller; α = 1 is your setting. Plots need Control System Toolbox; the Routh table only needs MATLAB.</p>
      </fieldset>
      <p className="matlab-progress" role="status">{busy ? `${busy === 'check' ? 'Checking MATLAB and licenses' : busy === 'simulate' ? 'Running the Simulink model' : `Calculating ${busy} in MATLAB`}… MATLAB startup may take a minute.` : capabilities ? `MATLAB ${capabilities.release} · Simulink ${capabilities.simulink.installed && capabilities.simulink.licensed ? 'available' : 'unavailable'} · Control System Toolbox ${capabilities.controlSystemToolbox.installed && capabilities.controlSystemToolbox.licensed ? 'available' : 'unavailable (required for frequency plots and root locus)'}` : 'Connection is not checked. Use the Windows launcher on the computer where MATLAB is installed.'}</p>
      {error && <p className="matlab-error" role="alert">{error}</p>}
      {analysis && <MatlabAnalysisView result={analysis.data} sourceLabel={analysis.sourceLabel} />}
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
