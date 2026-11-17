'use client';

import { useRef, useState } from 'react';
import type { Parameters } from '../../lib/simulation';
import { makeMatlabOnlineJob, MAX_ONLINE_RESULT_BYTES, validateMatlabAnalysis, validateMatlabCapabilities, validateMatlabOnlineResponse, validateMatlabResult, type AnalysisKind, type MatlabAnalysis, type MatlabCapabilities, type MatlabOnlineJob, type MatlabOperation, type MatlabRequest, type MatlabResult } from '../../lib/matlab-contract';
import MatlabAnalysisView from './MatlabAnalysisView';
import ResponsePlot from './MatlabResponsePlot';

type Props = { parameters: Parameters; initialState: { theta: number; omega: number }; onReplay: (result: MatlabResult) => void };

function downloadJob(job: MatlabOnlineJob) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(job, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = `pendulum-${job.operation}-${job.jobId}.job.json`; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function MatlabOnlinePanel({ parameters, initialState, onReplay }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [capabilities, setCapabilities] = useState<MatlabCapabilities | null>(null);
  const [result, setResult] = useState<MatlabResult | null>(null);
  const [resultJob, setResultJob] = useState<MatlabOnlineJob | null>(null);
  const [analysis, setAnalysis] = useState<{ data: MatlabAnalysis; sourceLabel: string } | null>(null);
  const [preparedJob, setPreparedJob] = useState<MatlabOnlineJob | null>(null);
  const [target, setTarget] = useState<'current' | 'last-simulation'>('current');
  const [frequencyMin, setFrequencyMin] = useState('0.01');
  const [frequencyMax, setFrequencyMax] = useState('1000');
  const [gainMax, setGainMax] = useState('10');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('Choose a job below. MATLAB runs in your signed-in MATLAB Online tab.');
  const [error, setError] = useState('');

  const prepare = (kind: 'check' | 'simulate' | AnalysisKind) => {
    setError('');
    try {
      const operation: MatlabOperation = kind === 'check' || kind === 'simulate' ? kind : 'analyze';
      const q = operation === 'analyze' && target === 'last-simulation' && result ? result.parameters : parameters;
      const { g, L, m, Kp, Kd, reference, disturbance } = q;
      const captured = { g, L, m, Kp, Kd, reference, disturbance };
      let request: unknown = {};
      if (operation === 'simulate') request = { schemaVersion: 1, parameters: captured, initialState: { ...initialState }, duration: 10, sampleTime: .01 } satisfies MatlabRequest;
      if (operation === 'analyze') request = { schemaVersion: 1, parameters: captured, analysis: kind, frequency: kind === 'bode' || kind === 'nyquist' ? { min: Number(frequencyMin), max: Number(frequencyMax) } : { min: .01, max: 1000 }, gainMax: kind === 'root-locus' ? Number(gainMax) : 10 };
      const source = operation === 'analyze' && target === 'last-simulation' && result ? 'last-simulation' : 'current';
      const job = makeMatlabOnlineJob(operation, request, source);
      downloadJob(job); setPreparedJob(job);
      setMessage('Job downloaded. Upload it to MATLAB Drive, run pendulum_lab_online, then download and load its .result.json file here. This download has not executed MATLAB.');
    } catch (value) { setError(value instanceof Error ? value.message : 'Could not prepare the MATLAB job.'); }
  };

  const load = async (file: File) => {
    setLoading(true); setError('');
    try {
      if (file.size > MAX_ONLINE_RESULT_BYTES) throw new Error('The MATLAB result file exceeds 2.5 MB. Choose the lab’s .result.json file.');
      const response = validateMatlabOnlineResponse(JSON.parse(await file.text()));
      const sourceLabel = `MATLAB Online · ${response.job.parameterSource === 'last-simulation' ? 'Last Simulink run settings' : 'Current settings'} captured ${new Date(response.job.createdAt).toLocaleString()}`;
      if (response.job.operation === 'check') setCapabilities(validateMatlabCapabilities(response.result));
      else if (response.job.operation === 'simulate') {
        setResult(validateMatlabResult(response.result)); setResultJob(response.job); setTarget('last-simulation');
      } else setAnalysis({ data: validateMatlabAnalysis(response.result), sourceLabel });
      setPreparedJob(current => current?.jobId === response.job.jobId ? null : current);
      setMessage(`Loaded MATLAB Online ${response.job.operation} result · job ${response.job.jobId}.`);
    } catch (value) { setError(value instanceof Error ? value.message : 'Could not load the MATLAB result file.'); }
    finally { setLoading(false); if (input.current) input.current.value = ''; }
  };

  return <section className="matlab-panel" aria-labelledby="matlab-online-title">
    <div className="matlab-heading"><div><span className="eyebrow">Run calculations in your browser</span><h3 id="matlab-online-title">MATLAB / Simulink Online</h3></div><span className="matlab-source-tag">Job download → Online run → Load result</span></div>
    <p>No Windows installation, CMD or local bridge is needed. Use your university account in <a href="https://matlab.mathworks.com/" target="_blank" rel="noreferrer">MATLAB Online ↗</a>.</p>
    <ol className="matlab-online-steps"><li>First time: upload the package’s <strong>matlab-simulink</strong> folder to MATLAB Drive and open that folder in MATLAB Online.</li><li>Download a job below, upload it to MATLAB Drive, then run <code>pendulum_lab_online</code> in MATLAB Online and select that job.</li><li>Download the generated file from <strong>matlab-simulink/online-results</strong>, then click <strong>Load MATLAB Online result</strong> here.</li></ol>
    <p>Simulink jobs capture the current parameters, θ = {initialState.theta.toFixed(4)} rad and θ̇ = {initialState.omega.toFixed(4)} rad/s, then simulate 10 seconds with constant reference and disturbance. Pause the animation to hold the starting state.</p>
    <div className="matlab-actions"><button type="button" disabled={loading} onClick={() => prepare('check')}>Download toolbox check job</button><button type="button" className="primary-action" disabled={loading} onClick={() => prepare('simulate')}>Download Simulink job</button><button type="button" disabled={loading} onClick={() => input.current?.click()}>Load MATLAB Online result</button></div>
    <input hidden ref={input} type="file" accept=".json,application/json" aria-label="MATLAB Online result file" onChange={event => { const file = event.target.files?.[0]; if (file) void load(file); }} />
    <fieldset className="matlab-analysis-controls" disabled={loading}><legend>MATLAB Online analysis · no simulation needed</legend>
      <label className="analysis-target">Analyze <select aria-label="Analysis parameter source" value={target} onChange={event => setTarget(event.target.value as 'current' | 'last-simulation')}><option value="current">Current app settings</option><option value="last-simulation" disabled={!result}>Last Simulink run settings</option></select></label>
      <div className="analysis-range"><label>ω min (rad/s)<input type="number" min="0.000001" max="1000000" step="any" value={frequencyMin} onChange={event => setFrequencyMin(event.target.value)} /></label><label>ω max (rad/s)<input type="number" min="0.000001" max="1000000" step="any" value={frequencyMax} onChange={event => setFrequencyMax(event.target.value)} /></label><label>Root-locus α max<input type="number" min="1" max="10000" step="any" value={gainMax} onChange={event => setGainMax(event.target.value)} /></label></div>
      <div className="analysis-option-buttons"><button type="button" onClick={() => prepare('bode')}>Download Bode job</button><button type="button" onClick={() => prepare('nyquist')}>Download Nyquist job</button><button type="button" onClick={() => prepare('root-locus')}>Download root locus job</button><button type="button" onClick={() => prepare('routh')}>Download Routh table job</button></div>
      <p>Bode/Nyquist use the selected frequency range. Root locus varies α on the selected PD controller. Plots need Control System Toolbox; the Routh table needs only MATLAB.</p>
    </fieldset>
    <p className="matlab-progress" role="status">{loading ? 'Reading and validating the MATLAB Online result…' : message}</p>
    {preparedJob && <p className="online-job-summary">Pending downloaded job: <strong>{preparedJob.operation === 'analyze' ? preparedJob.request.analysis : preparedJob.operation}</strong> · {preparedJob.jobId} · settings captured {new Date(preparedJob.createdAt).toLocaleString()}.</p>}
    {capabilities && <p>Imported toolbox check: MATLAB {capabilities.release} · Simulink {capabilities.simulink.installed && capabilities.simulink.licensed ? 'available' : 'unavailable'} · Control System Toolbox {capabilities.controlSystemToolbox.installed && capabilities.controlSystemToolbox.licensed ? 'available' : 'unavailable'}.</p>}
    {error && <p className="matlab-error" role="alert">{error}</p>}
    {analysis && <MatlabAnalysisView result={analysis.data} sourceLabel={analysis.sourceLabel} />}
    {result && <div className="matlab-result">
      <h4>MATLAB Online / Simulink result · {result.release}</h4>
      <p>Imported run · captured {resultJob ? new Date(resultJob.createdAt).toLocaleString() : ''} · initial θ {result.initialState.theta.toFixed(4)} rad · θ̇ {result.initialState.omega.toFixed(4)} rad/s · Kp {result.parameters.Kp} · Kd {result.parameters.Kd}.</p>
      <ResponsePlot result={result} />
      <button type="button" disabled={loading} onClick={() => onReplay(result)}>Replay MATLAB result in animation</button>
      <p>Replay is optional and uses the imported MATLAB states and force. Changing parameters, dragging or applying a pulse returns to the browser simulation.</p>
    </div>}
  </section>;
}
