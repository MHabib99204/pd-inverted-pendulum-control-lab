'use client';

import { useId, useRef } from 'react';
import type { Parameters } from '../../lib/simulation';
import type { MatlabResult } from '../../lib/matlab-contract';
import MatlabPanel from './MatlabPanel';

export default function SystemDiagram({ parameters, initialState, onReplay }: { parameters: Parameters; initialState: { theta: number; omega: number }; onReplay: (result: MatlabResult) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const arrow = `url(#${id}-arrow)`;
  const { g, L, m, Kp, Kd } = parameters;

  return (
    <>
      <button type="button" className="diagram-trigger" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="8" y="7" width="9" height="10" rx="2" /><path d="M1 12h7m9 0h6m-3-3 3 3-3 3M20 18v4H4V12" />
        </svg>
        System block diagram
      </button>
      <dialog ref={dialog} className="system-diagram" aria-labelledby={`${id}-heading`} onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close();
      }}>
        <header className="diagram-header">
          <div><span className="eyebrow">Inside the feedback loop</span><h2 id={`${id}-heading`}>System block diagram</h2><p>How the PD controller balances the pendulum.</p></div>
          <button type="button" className="diagram-close" aria-label="Close block diagram" onClick={() => dialog.current?.close()}>Close <span aria-hidden="true">×</span></button>
        </header>
        <p className="diagram-scroll-hint">Scroll sideways to explore the full diagram.</p>
        <div className="diagram-scroll" tabIndex={0} aria-label="Scrollable system block diagram">
          <svg viewBox="0 0 1120 370" role="img" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}>
            <title id={`${id}-title`}>Ideal PD control of the linearized inverted pendulum</title>
            <desc id={`${id}-description`}>The reference angle r enters a summing junction with negative feedback of theta, producing error e = r minus theta. The ideal PD controller Kp plus Kd s produces control force u. External disturbance d, including held force and pulses, is added to u. The pendulum transfer function is minus one divided by m L s squared minus m g. Its output is the angle theta, which returns through unity feedback to the negative input of the first junction.</desc>
            <defs><marker id={`${id}-arrow`} markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto"><path d="M0 1L8 4.5L0 8" className="diagram-arrow" /></marker></defs>

            <text x="54" y="155" className="diagram-signal">r(t)</text>
            <text x="78" y="205" className="diagram-caption">reference angle</text>
            <path d="M68 180H156" className="diagram-wire" markerEnd={arrow} />
            <circle cx="180" cy="180" r="22" className="diagram-sum" />
            <text x="180" y="187" className="diagram-sigma">Σ</text>
            <text x="145" y="166" className="diagram-sign">+</text>
            <text x="200" y="230" className="diagram-sign">−</text>
            <path d="M204 180H277" className="diagram-wire" markerEnd={arrow} />
            <text x="240" y="155" className="diagram-signal">e(t)</text>

            <rect x="282" y="115" width="208" height="130" rx="13" className="diagram-block" />
            <text x="386" y="146" className="diagram-block-title">Ideal PD controller</text>
            <text x="386" y="183" className="diagram-equation">C(s) = Kp + Kd s</text>
            <text x="386" y="218" className="diagram-values">Kp {Kp.toFixed(2)} · Kd {Kd.toFixed(2)}</text>
            <path d="M490 180H564" className="diagram-wire" markerEnd={arrow} />
            <text x="526" y="155" className="diagram-signal">u(t)</text>
            <text x="550" y="167" className="diagram-sign">+</text>

            <circle cx="588" cy="180" r="22" className="diagram-sum" />
            <text x="588" y="187" className="diagram-sigma">Σ</text>
            <text x="588" y="54" className="diagram-signal">d(t)</text>
            <text x="588" y="76" className="diagram-caption">held disturbance + force pulses</text>
            <path d="M588 92V155" className="diagram-wire" markerEnd={arrow} />
            <text x="610" y="140" className="diagram-sign">+</text>
            <path d="M612 180H683" className="diagram-wire" markerEnd={arrow} />
            <text x="648" y="155" className="diagram-signal">u + d</text>

            <rect x="688" y="115" width="268" height="130" rx="13" className="diagram-block diagram-plant" />
            <text x="822" y="146" className="diagram-block-title">Linearized pendulum</text>
            <text x="822" y="183" className="diagram-equation">G(s) = −1 / (mL s² − mg)</text>
            <text x="822" y="218" className="diagram-values">m {m.toFixed(2)} kg · L {L.toFixed(2)} m · g {g.toFixed(2)} m/s²</text>
            <path d="M956 180H1080" className="diagram-wire" markerEnd={arrow} />
            <text x="1030" y="155" className="diagram-signal">θ(t)</text>
            <text x="1030" y="207" className="diagram-caption">output angle</text>
            <circle cx="1012" cy="180" r="4" className="diagram-node" />
            <path d="M1012 180V310H180V205" className="diagram-wire diagram-feedback" markerEnd={arrow} />
            <text x="588" y="343" className="diagram-caption">Unity feedback · y(t) = θ(t)</text>
          </svg>
        </div>
        <div className="diagram-notes">
          <section><h3>Error and controller</h3><p className="diagram-formula">e = r − θ<br />u = Kp·e + Kd·ė</p><p>The measured angle returns to the negative input. Changing the reference includes the ideal derivative kick.</p></section>
          <section><h3>Pendulum dynamics</h3><p className="diagram-formula">θ̈ = (g/L)θ − (u + d)/(mL)</p><p>The negative plant input is part of this model’s sign convention. Stable gains require Kp &lt; −mg and Kd &lt; 0.</p></section>
        </div>
        <MatlabPanel parameters={parameters} initialState={initialState} onReplay={(result) => { onReplay(result); dialog.current?.close(); }} />
        <p className="diagram-footer">Values match your current parameter settings. The simulation keeps its current playback state while this diagram is open.</p>
      </dialog>
    </>
  );
}
