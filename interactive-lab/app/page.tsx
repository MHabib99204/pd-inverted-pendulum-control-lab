'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type p5 from 'p5';
import { controller, integrateState, type Parameters, type SimulationState } from '../lib/simulation';

type Snapshot = { t: number; theta: number; omega: number; error: number; control: number; disturbance: number; totalForce: number };

const DEFAULTS: Parameters = { g: 9.81, L: 1, m: 1, Kp: -19.62, Kd: -4, reference: 0, disturbance: 0, speed: 1 };
const INITIAL_SNAPSHOT: Snapshot = { t: 0, theta: 0.1, omega: 0, error: -0.1, control: 1.962, disturbance: 0, totalForce: 1.962 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const formatSigned = (value: number, digits = 4) => Number.isFinite(value) ? `${value >= 0 ? '+' : ''}${value.toFixed(digits)}` : '—';

function calculatePoles(params: Parameters) {
  const a1 = -params.Kd / (params.m * params.L);
  const a0 = -(params.g / params.L + params.Kp / (params.m * params.L));
  const discriminant = a1 * a1 - 4 * a0;
  if (discriminant >= 0) {
    const root = Math.sqrt(discriminant);
    return { stable: a1 > 0 && a0 > 0, label: `${formatSigned((-a1 + root) / 2, 3)}, ${formatSigned((-a1 - root) / 2, 3)}` };
  }
  const real = -a1 / 2;
  const imaginary = Math.sqrt(-discriminant) / 2;
  return { stable: a1 > 0 && a0 > 0, label: `${formatSigned(real, 3)} ± j${imaginary.toFixed(3)}` };
}

function ParameterSlider({ label, symbol, value, min, max, step, unit, onChange }: {
  label: string; symbol: string; value: number; min: number; max: number; step: number; unit: string; onChange: (value: number) => void;
}) {
  return (
    <label className="parameter-control">
      <span className="parameter-label">
        <span><strong>{symbol}</strong> {label}</span>
        <span className="parameter-value">{value.toFixed(step < 0.1 ? 2 : 1)} {unit}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

export default function Home() {
  const sketchHostRef = useRef<HTMLDivElement>(null);
  const paramsRef = useRef<Parameters>(DEFAULTS);
  const simulationRef = useRef<SimulationState>({ t: 0, theta: 0.1, omega: 0, running: true, pulse: 0, pulseEndsAt: 0, accumulator: 0, appliedReference: DEFAULTS.reference, history: [] });
  const p5Ref = useRef<{ remove: () => void } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [params, setParams] = useState(DEFAULTS);
  const [snapshot, setSnapshot] = useState(INITIAL_SNAPSHOT);
  const [running, setRunning] = useState(true);
  const [recording, setRecording] = useState(false);

  useEffect(() => { paramsRef.current = params; }, [params]);
  const poles = useMemo(() => calculatePoles(params), [params]);
  const smallAngle = Math.abs(snapshot.theta) <= 0.35;

  const updateParameter = useCallback((key: keyof Parameters, value: number) => {
    setParams((current) => ({ ...current, [key]: value }));
  }, []);

  const toggleRunning = useCallback(() => {
    simulationRef.current.running = !simulationRef.current.running;
    setRunning(simulationRef.current.running);
  }, []);

  const resetSimulation = useCallback(() => {
    Object.assign(simulationRef.current, { t: 0, theta: 0.1, omega: 0, pulse: 0, pulseEndsAt: 0, accumulator: 0, appliedReference: paramsRef.current.reference, history: [] });
    setSnapshot(INITIAL_SNAPSHOT);
  }, []);

  const kick = useCallback((force: number) => {
    simulationRef.current.pulse = force;
    simulationRef.current.pulseEndsAt = simulationRef.current.t + 0.22;
  }, []);

  const toggleRecording = useCallback(() => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    const canvas = sketchHostRef.current?.querySelector('canvas');
    if (!canvas || typeof canvas.captureStream !== 'function') return;
    const stream = canvas.captureStream(60);
    const type = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: type });
    chunksRef.current = [];
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
    recorder.onstop = () => {
      const url = URL.createObjectURL(new Blob(chunksRef.current, { type }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `pd-state-lab-${new Date().toISOString().replace(/[:.]/g, '-')}.webm`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
  }, [recording]);

  useEffect(() => {
    let cancelled = false;
    const pointerEvents = new AbortController();
    async function mountSketch() {
      if (!sketchHostRef.current || p5Ref.current) return;
      const p5Module = await import('p5');
      if (cancelled || !sketchHostRef.current) return;
      const P5 = p5Module.default;

      const sketch = (p: p5) => {
        let dragging = false;
        let lastUiUpdate = 0;
        const setLineDash = (segments: number[]) => (p.drawingContext as CanvasRenderingContext2D).setLineDash(segments);
        const getCanvasSize = () => {
          const width = Math.max(680, sketchHostRef.current?.clientWidth ?? 900);
          return { width, height: Math.round(width * 0.56) };
        };
        const integrate = (dt: number) => {
          const s = simulationRef.current;
          const q = paramsRef.current;
          integrateState(s, q, dt);
          if (!Number.isFinite(s.theta) || Math.abs(s.theta) > 1000) {
            s.theta = clamp(s.theta || 0, -1000, 1000); s.omega = clamp(s.omega || 0, -1000, 1000); s.running = false; setRunning(false);
          }
          if (s.history.length === 0 || s.t - s.history[s.history.length - 1].t >= 1 / 45) {
            s.history.push({ t: s.t, theta: s.theta, omega: s.omega, r: q.reference, u: controller(s.theta, s.omega, q) });
            const cutoff = s.t - 12;
            while (s.history.length > 2 && s.history[0].t < cutoff) s.history.shift();
          }
        };
        const roundedRect = (x: number, y: number, w: number, h: number, radius: number, fill: string, stroke: string) => {
          p.fill(fill); p.stroke(stroke); p.strokeWeight(1); p.rect(x, y, w, h, radius);
        };
        const drawArrow = (x: number, y: number, length: number, color: string) => {
          if (Math.abs(length) < 2) return;
          p.stroke(color); p.fill(color); p.strokeWeight(4); p.line(x, y, x + length, y);
          const direction = Math.sign(length);
          p.triangle(x + length, y, x + length - 11 * direction, y - 7, x + length - 11 * direction, y + 7);
        };
        const drawTrace = (x: number, y: number, w: number, h: number) => {
          const s = simulationRef.current; const history = s.history;
          roundedRect(x, y, w, h, 12, '#111b2c', '#263653');
          p.noFill(); p.stroke('#263653'); p.strokeWeight(1);
          for (let i = 1; i < 4; i += 1) p.line(x + 12, y + (h * i) / 4, x + w - 12, y + (h * i) / 4);
          p.fill('#aebbd0'); p.noStroke(); p.textSize(12); p.text('θ(t) and r(t) · last 12 s', x + 14, y + 20);
          if (history.length < 2) return;
          const maxAngle = Math.max(0.12, ...history.map((v) => Math.abs(v.theta)), ...history.map((v) => Math.abs(v.r)));
          const start = s.t - 12;
          const mapX = (time: number) => x + 12 + ((time - start) / 12) * (w - 24);
          const mapY = (angle: number) => y + h / 2 - (angle / maxAngle) * (h * 0.38);
          p.stroke('#5de1c1'); p.strokeWeight(2.3); p.noFill(); p.beginShape(); history.forEach((v) => p.vertex(mapX(v.t), mapY(v.theta))); p.endShape();
          p.stroke('#ffb35c'); p.strokeWeight(1.5); setLineDash([6, 5]); p.beginShape(); history.forEach((v) => p.vertex(mapX(v.t), mapY(v.r))); p.endShape(); setLineDash([]);
        };
        const drawPhase = (x: number, y: number, w: number, h: number) => {
          const history = simulationRef.current.history;
          roundedRect(x, y, w, h, 12, '#111b2c', '#263653');
          p.stroke('#263653'); p.strokeWeight(1); p.line(x + w / 2, y + 28, x + w / 2, y + h - 12); p.line(x + 12, y + h / 2 + 8, x + w - 12, y + h / 2 + 8);
          p.fill('#aebbd0'); p.noStroke(); p.textSize(12); p.text('phase portrait · θ vs θ̇', x + 14, y + 20);
          if (history.length < 2) return;
          const thetaScale = Math.max(0.12, ...history.map((v) => Math.abs(v.theta)));
          const omegaScale = Math.max(0.2, ...history.map((v) => Math.abs(v.omega)));
          p.stroke('#8ca8ff'); p.strokeWeight(2); p.noFill(); p.beginShape();
          history.forEach((v) => p.vertex(x + w / 2 + (v.theta / thetaScale) * w * 0.42, y + h / 2 + 8 - (v.omega / omegaScale) * h * 0.35)); p.endShape();
        };

        p.setup = () => {
          const size = getCanvasSize(); const canvas = p.createCanvas(size.width, size.height); canvas.parent(sketchHostRef.current!);
          p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2)); p.textFont('ui-monospace, SFMono-Regular, Menlo, monospace');
          const element = canvas.elt as HTMLCanvasElement;
          let activePointer: number | null = null;
          const position = (event: PointerEvent) => {
            const bounds = element.getBoundingClientRect();
            return { x: (event.clientX - bounds.left) * p.width / bounds.width, y: (event.clientY - bounds.top) * p.height / bounds.height };
          };
          const moveBob = ({ x, y }: { x: number; y: number }) => {
            const sceneWidth = p.width * 0.59;
            const pivotX = sceneWidth * 0.52;
            const pivotY = p.height * 0.82 - clamp(sceneWidth * 0.25, 135, 210) * 0.34;
            simulationRef.current.theta = clamp(Math.atan2(x - pivotX, -(y - pivotY)), -1.25, 1.25);
            simulationRef.current.omega = 0;
            simulationRef.current.history = [];
          };
          element.addEventListener('pointerdown', (event) => {
            if (event.button !== 0 || activePointer !== null) return;
            const point = position(event);
            const sceneWidth = p.width * 0.59;
            if (point.x < 0 || point.x >= sceneWidth || point.y < 0 || point.y >= p.height) return;
            const q = paramsRef.current;
            const pivotX = sceneWidth * 0.52;
            const pivotY = p.height * 0.82 - clamp(sceneWidth * 0.25, 135, 210) * 0.34;
            const rodLength = clamp(p.height * 0.43 * q.L, p.height * 0.24, p.height * 0.52);
            const angle = clamp(simulationRef.current.theta, -1.25, 1.25);
            const bobX = pivotX + rodLength * Math.sin(angle);
            const bobY = pivotY - rodLength * Math.cos(angle);
            if (Math.hypot(point.x - bobX, point.y - bobY) > (28 + 9 * Math.sqrt(q.m)) / 2 + 8) return;
            activePointer = event.pointerId;
            dragging = true;
            element.setPointerCapture(event.pointerId);
            moveBob(point);
            event.preventDefault();
          }, { signal: pointerEvents.signal });
          element.addEventListener('pointermove', (event) => {
            if (event.pointerId !== activePointer) return;
            moveBob(position(event));
            event.preventDefault();
          }, { signal: pointerEvents.signal });
          const endDrag = (event: PointerEvent) => {
            if (event.pointerId !== activePointer) return;
            activePointer = null;
            dragging = false;
            if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
          };
          element.addEventListener('pointerup', endDrag, { signal: pointerEvents.signal });
          element.addEventListener('pointercancel', endDrag, { signal: pointerEvents.signal });
          element.addEventListener('lostpointercapture', endDrag, { signal: pointerEvents.signal });
        };
        p.windowResized = () => { const size = getCanvasSize(); p.resizeCanvas(size.width, size.height); };

        p.draw = () => {
          const s = simulationRef.current; const q = paramsRef.current;
          if (s.running && !dragging) {
            s.accumulator += Math.min(p.deltaTime / 1000, 0.05) * q.speed;
            const dt = 1 / 240;
            while (s.accumulator >= dt) { integrate(dt); s.accumulator -= dt; }
          }
          const external = q.disturbance + (s.t < s.pulseEndsAt ? s.pulse : 0);
          const control = controller(s.theta, s.omega, q); const totalForce = control + external; const error = q.reference - s.theta;
          if (p.millis() - lastUiUpdate > 80) {
            lastUiUpdate = p.millis(); setSnapshot({ t: s.t, theta: s.theta, omega: s.omega, error, control, disturbance: external, totalForce });
          }

          p.background('#08111f'); const width = p.width; const height = p.height; const sceneWidth = width * 0.59;
          p.stroke('#15243a'); p.strokeWeight(1);
          for (let gx = 0; gx < sceneWidth; gx += 42) p.line(gx, 0, gx, height);
          for (let gy = 0; gy < height; gy += 42) p.line(0, gy, sceneWidth, gy);
          const groundY = height * 0.82; const pivotX = sceneWidth * 0.52; const cartWidth = clamp(sceneWidth * 0.25, 135, 210); const cartHeight = cartWidth * 0.34; const pivotY = groundY - cartHeight;
          const rodLength = clamp(height * 0.43 * q.L, height * 0.24, height * 0.52); const displayTheta = clamp(s.theta, -1.25, 1.25);
          const bobX = pivotX + rodLength * Math.sin(displayTheta); const bobY = pivotY - rodLength * Math.cos(displayTheta);
          p.stroke('#8291a8'); p.strokeWeight(2); p.line(24, groundY + 18, sceneWidth - 24, groundY + 18);
          p.fill('#1c3655'); p.stroke('#5b84b5'); p.strokeWeight(2); p.rect(pivotX - cartWidth / 2, groundY - cartHeight, cartWidth, cartHeight, 8);
          p.fill('#0b1019'); p.stroke('#8aa0bd'); p.circle(pivotX - cartWidth * 0.3, groundY + 14, 30); p.circle(pivotX + cartWidth * 0.3, groundY + 14, 30);
          p.stroke('#d7e2ef'); p.strokeWeight(6); p.line(pivotX, pivotY, bobX, bobY);
          p.fill('#ffb35c'); p.stroke('#ffe0ad'); p.strokeWeight(2); p.circle(bobX, bobY, 28 + 9 * Math.sqrt(q.m));
          p.fill('#08111f'); p.circle(pivotX, pivotY, 10);
          p.stroke('#52627a'); p.strokeWeight(1.5); setLineDash([5, 5]); p.line(pivotX, pivotY, pivotX, pivotY - rodLength * 0.62); setLineDash([]);
          p.noFill(); p.stroke('#5de1c1'); p.strokeWeight(2);
          if (displayTheta !== 0) p.arc(pivotX, pivotY, 88, 88, -p.HALF_PI + Math.min(0, displayTheta), -p.HALF_PI + Math.max(0, displayTheta));
          p.fill('#5de1c1'); p.noStroke(); p.textSize(14); p.text(`θ ${formatSigned(s.theta, 3)} rad`, pivotX + 17, pivotY - 49);
          drawArrow(pivotX, groundY - cartHeight * 0.52, clamp(totalForce * 22, -sceneWidth * 0.22, sceneWidth * 0.22), '#ff6b63');
          p.fill('#ff8a82'); p.noStroke(); p.textSize(13); p.textAlign(p.CENTER); p.text(`total force ${formatSigned(totalForce, 3)} N`, pivotX, groundY - cartHeight - 13); p.textAlign(p.LEFT);
          p.fill('#d7e2ef'); p.noStroke(); p.textSize(17); p.text('PD inverted-pendulum state laboratory', 24, 31);
          p.fill('#8394ad'); p.textSize(12); p.text('drag the bob · change parameters live · apply force while running', 24, 51);
          roundedRect(22, 70, sceneWidth * 0.44, 132, 12, '#111b2c', '#263653');
          p.fill('#d7e2ef'); p.noStroke(); p.textSize(12);
          [`t       ${s.t.toFixed(2)} s`, `x₁ = θ  ${formatSigned(s.theta)} rad`, `x₂ = θ̇ ${formatSigned(s.omega)} rad/s`, `r       ${formatSigned(q.reference)} rad`, `e = r-y ${formatSigned(error)} rad`].forEach((line, i) => p.text(line, 36, 92 + i * 23));
          roundedRect(sceneWidth * 0.47, 70, sceneWidth * 0.48, 132, 12, '#111b2c', '#263653');
          p.fill('#d7e2ef'); p.noStroke(); p.textSize(12);
          [`u = Kp·e + Kd·ė`, `u       ${formatSigned(control)} N`, `d       ${formatSigned(external)} N`, `u+d     ${formatSigned(totalForce)} N`, `g ${q.g.toFixed(2)}  L ${q.L.toFixed(2)}  m ${q.m.toFixed(2)}`].forEach((line, i) => p.text(line, sceneWidth * 0.47 + 14, 92 + i * 23));
          p.fill(Math.abs(s.theta) <= 0.35 ? '#5de1c1' : '#ffb35c'); p.textSize(11);
          p.text(Math.abs(s.theta) <= 0.35 ? 'inside small-angle region' : 'visual warning: outside small-angle model range', 24, height - 18);
          const plotX = sceneWidth + 18; const plotWidth = width - plotX - 18;
          drawTrace(plotX, 18, plotWidth, height * 0.47 - 24); drawPhase(plotX, height * 0.5, plotWidth, height * 0.47 - 18);
        };

      };
      p5Ref.current = new P5(sketch);
    }
    mountSketch();
    return () => { cancelled = true; pointerEvents.abort(); p5Ref.current?.remove(); p5Ref.current = null; };
  }, []);

  return (
    <main className="lab-shell">
      <header className="topbar">
        <div><span className="eyebrow">StateLab / control intuition</span><h1>Interactive PD pendulum</h1></div>
        <div className={`stability-indicator ${poles.stable ? 'is-stable' : 'is-unstable'}`}>
          <span className="status-dot" /><div><strong>{poles.stable ? 'Asymptotically stable' : 'Unstable / marginal'}</strong><span>poles: {poles.label}</span></div>
        </div>
      </header>

      <section className="workspace">
        <div className="simulation-column">
          <div className="sketch-frame" ref={sketchHostRef} aria-label="Interactive animated inverted pendulum simulation" />
          <div className="live-strip" aria-live="polite">
            <div><span>state x₁</span><strong>{formatSigned(snapshot.theta)} rad</strong></div>
            <div><span>state x₂</span><strong>{formatSigned(snapshot.omega)} rad/s</strong></div>
            <div><span>control u</span><strong>{formatSigned(snapshot.control)} N</strong></div>
            <div><span>external d</span><strong>{formatSigned(snapshot.disturbance)} N</strong></div>
            <div><span>model region</span><strong className={smallAngle ? 'good-value' : 'warn-value'}>{smallAngle ? 'small angle' : 'outside range'}</strong></div>
          </div>
        </div>

        <aside className="control-panel">
          <div className="control-actions"><button type="button" className="primary-action" onClick={toggleRunning}>{running ? 'Pause simulation' : 'Resume simulation'}</button><button type="button" onClick={resetSimulation}>Reset</button></div>
          <section className="control-section">
            <div className="section-heading"><div><span className="section-number">01</span><h2>Physical parameters</h2></div><span>change live</span></div>
            <ParameterSlider label="gravity" symbol="g" value={params.g} min={1} max={20} step={0.1} unit="m/s²" onChange={(v) => updateParameter('g', v)} />
            <ParameterSlider label="rod length" symbol="L" value={params.L} min={0.25} max={2.5} step={0.05} unit="m" onChange={(v) => updateParameter('L', v)} />
            <ParameterSlider label="tip mass" symbol="m" value={params.m} min={0.2} max={5} step={0.1} unit="kg" onChange={(v) => updateParameter('m', v)} />
          </section>
          <section className="control-section">
            <div className="section-heading"><div><span className="section-number">02</span><h2>PD controller</h2></div><span>Kp &lt; −mg, Kd &lt; 0</span></div>
            <ParameterSlider label="proportional gain" symbol="Kp" value={params.Kp} min={-60} max={20} step={0.1} unit="" onChange={(v) => updateParameter('Kp', v)} />
            <ParameterSlider label="derivative gain" symbol="Kd" value={params.Kd} min={-15} max={8} step={0.1} unit="" onChange={(v) => updateParameter('Kd', v)} />
          </section>
          <section className="control-section input-section">
            <div className="section-heading"><div><span className="section-number">03</span><h2>Inputs while running</h2></div><span>reference + force</span></div>
            <ParameterSlider label="reference angle" symbol="r" value={params.reference} min={-0.3} max={0.3} step={0.01} unit="rad" onChange={(v) => updateParameter('reference', v)} />
            <p className="model-note">Reference steps include the ideal PD derivative kick. Its instantaneous force impulse is not shown as a finite force.</p>
            <ParameterSlider label="held disturbance" symbol="d" value={params.disturbance} min={-8} max={8} step={0.1} unit="N" onChange={(v) => updateParameter('disturbance', v)} />
            <div className="pulse-buttons"><button type="button" onClick={() => kick(-6)}>← −6 N pulse</button><button type="button" onClick={() => kick(6)}>+6 N pulse →</button></div>
          </section>
          <section className="control-section compact-section">
            <div className="section-heading"><div><span className="section-number">04</span><h2>Playback</h2></div></div>
            <ParameterSlider label="time scale" symbol="×" value={params.speed} min={0.1} max={2} step={0.1} unit="" onChange={(v) => updateParameter('speed', v)} />
            <button type="button" className={recording ? 'recording-action' : ''} onClick={toggleRecording}>{recording ? 'Stop & download recording' : 'Record animation'}</button>
          </section>
          <p className="model-note">Model: θ̈ = (g/L)θ − (u+d)/(mL). Cart translation is intentionally fixed because no cart-position state was supplied.</p>
        </aside>
      </section>
    </main>
  );
}

