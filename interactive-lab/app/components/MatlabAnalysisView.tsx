'use client';

import { useState } from 'react';
import type { MatlabAnalysis } from '../../lib/matlab-contract';

const format = (value: number) => value === 0 ? '0' : Number(value.toPrecision(6)).toString();
const signClass = (value: number) => value > 0 ? 'rh-positive' : value < 0 ? 'rh-negative' : 'rh-zero';

export default function MatlabAnalysisView({ result, sourceLabel }: { result: MatlabAnalysis; sourceLabel: string }) {
  const [expanded, setExpanded] = useState(false);
  const q = result.parameters, rh = result.routh;
  const image = result.image ? `data:image/png;base64,${result.image.base64}` : null;
  const axes = result.analysis === 'bode'
    ? { x: 'Angular frequency ω (rad/s, logarithmic)', y: 'Gain magnitude (dB) — upper plot; Phase (°) — lower plot' }
    : result.analysis === 'nyquist'
      ? { x: 'Real part Re[L(jω)]', y: 'Imaginary part Im[L(jω)]' }
      : { x: 'Real part σ = Re(s) (1/s)', y: 'Imaginary part ω = Im(s) (rad/s)' };
  const stability = rh.status === 'stable' ? 'Asymptotically stable' : rh.status === 'marginal' ? 'Marginal / boundary' : 'Unstable';
  return (
    <section className="matlab-analysis-result" aria-label="MATLAB analysis result">
      <header className="analysis-result-heading"><div><span className="eyebrow">Calculated in MATLAB · {result.release}</span><h4>{result.title}</h4></div><span className={`analysis-stability rh-${rh.status}`}>{stability}</span></header>
      <p>{sourceLabel} · Kp {q.Kp} · Kd {q.Kd} · m {q.m} kg · L {q.L} m · g {q.g} m/s²</p>
      <p className="analysis-axis-guide">{result.axisDescription}</p>
      {image && <>
        <div className="analysis-plot-actions"><button type="button" aria-pressed={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? 'Fit plot to window' : 'Full-size plot'}</button><a href={image} download={`pendulum-${result.analysis}.png`}>Download MATLAB plot</a></div>
        <dl className="plot-axis-key" aria-label="Plot axis directions and units">
          <div><dt>Horizontal (x) →</dt><dd>{axes.x}</dd></div>
          <div><dt>Vertical (y) ↑</dt><dd>{axes.y}</dd></div>
        </dl>
        <div className={`analysis-image-shell ${expanded ? 'analysis-image-expanded' : ''}`} tabIndex={0} aria-label="Scrollable MATLAB plot">
          {/* eslint-disable-next-line @next/next/no-img-element -- Display MATLAB's exported PNG directly, including in the portable offline bundle. */}
          <img src={image} alt={result.title} />
        </div>
        <p>{result.analysis === 'root-locus' ? `Sweep: 0 ≤ α ≤ ${result.gainMax}. The selected controller is α = 1; reduce αmax for a closer view of the low-gain branches.` : `Frequency sweep: ${result.frequency.min} to ${result.frequency.max} rad/s. Bode and Nyquist describe the open-loop L(s) = C(s)G(s).`}</p>
      </>}
      {result.analysis === 'routh' && <>
        <p className="analysis-polynomial">Δ(s) = ({format(rh.coefficients[0])})s² + ({format(rh.coefficients[1])})s + ({format(rh.coefficients[2])})</p>
        <div className="rh-table-wrap"><table className="rh-table"><caption>Routh–Hurwitz array · first column highlighted</caption><thead><tr><th scope="col">Power of s</th><th scope="col">First column</th><th scope="col">Second column</th></tr></thead><tbody>{rh.rows.map((row, index) => <tr key={index}><th scope="row">{['s²', 's¹', 's⁰'][index]}</th><td className={signClass(row[0])}>{format(row[0])}</td><td>{format(row[1])}</td></tr>)}</tbody></table></div>
        <p>Sign changes: <strong>{rh.signChanges}</strong> · Right-half-plane poles: <strong>{rh.rightHalfPlanePoles}</strong> · Imaginary-axis poles: <strong>{rh.imaginaryAxisPoles}</strong></p>
        <ul className="rh-notes">{rh.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
      </>}
      <p className="analysis-poles">Closed-loop poles: {result.poles.map(p => `${format(p.real)} ${p.imag < 0 ? '−' : '+'} j${format(Math.abs(p.imag))}`).join(' ; ')}</p>
      <details className="analysis-transfers"><summary>Transfer functions and characteristic polynomial</summary>
        {Object.values(result.transferFunctions).map(value => <code key={value}>{value}</code>)}
        <code>Δ(s) = ({format(rh.coefficients[0])})s² + ({format(rh.coefficients[1])})s + ({format(rh.coefficients[2])})</code>
        <p>Stability uses the full two-state characteristic polynomial, including boundary cases; pole-zero cancellations are not used to hide an internal mode.</p>
      </details>
    </section>
  );
}
