'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type p5 from 'p5';
import { controller, integrateState, type Parameters, type SimulationState } from '../lib/simulation';
import { hitsPendulum, MAX_DISPLAY_ANGLE, pendulumGeometry } from '../lib/pendulum-geometry';
import SystemDiagram from './components/SystemDiagram';
import { sampleMatlabResult, type MatlabResult } from '../lib/matlab-contract';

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
  const matlabReplayRef = useRef<MatlabResult | null>(null);

  const [params, setParams] = useState(DEFAULTS);
  const [snapshot, setSnapshot] = useState(INITIAL_SNAPSHOT);
  const [running, setRunning] = useState(true);
  const [recording, setRecording] = useState(false);
  const [simulationSource, setSimulationSource] = useState<'browser' | 'matlab'>('browser');

  useEffect(() => { paramsRef.current = params; }, [params]);
  const poles = useMemo(() => calculatePoles(params), [params]);
  const smallAngle = Math.abs(snapshot.theta) <= 0.35;

  const resumeBrowser = useCallback(() => {
    matlabReplayRef.current = null;
    setSimulationSource('browser');
  }, []);

  const replayMatlab = useCallback((result: MatlabResult) => {
    const first = result.samples[0];
    const next = { ...paramsRef.current, ...result.parameters };
    paramsRef.current = next; setParams(next);
    matlabReplayRef.current = result;
    Object.assign(simulationRef.current, { t: 0, theta: first.theta, omega: first.omega, running: true, pulse: 0, pulseEndsAt: 0, accumulator: 0, appliedReference: next.reference, history: [] });
    setRunning(true); setSimulationSource('matlab');
    requestAnimationFrame(() => sketchHostRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, []);

  const updateParameter = useCallback((key: keyof Parameters, value: number) => {
    if (key !== 'speed') resumeBrowser();
    setParams((current) => ({ ...current, [key]: value }));
  }, [resumeBrowser]);

  const toggleRunning = useCallback(() => {
    if (matlabReplayRef.current && simulationRef.current.t >= matlabReplayRef.current.duration) {
      const first = matlabReplayRef.current.samples[0];
      Object.assign(simulationRef.current, { t: 0, theta: first.theta, omega: first.omega, accumulator: 0, history: [] });
    }
    simulationRef.current.running = !simulationRef.current.running;
    setRunning(simulationRef.current.running);
  }, []);

  const resetSimulation = useCallback(() => {
    resumeBrowser();
    Object.assign(simulationRef.current, { t: 0, theta: 0.1, omega: 0, pulse: 0, pulseEndsAt: 0, accumulator: 0, appliedReference: paramsRef.current.reference, history: [] });
    setSnapshot(INITIAL_SNAPSHOT);
  }, [resumeBrowser]);

  const kick = useCallback((force: number) => {
    resumeBrowser();
    simulationRef.current.pulse = force;
    simulationRef.current.pulseEndsAt = simulationRef.current.t + 0.22;
  }, [resumeBrowser]);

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
          return { width, height: Math.max(560, Math.round(width * 0.56)) };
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
          p.push();
          roundedRect(x, y, w, h, 12, '#111b2c', '#263653');
          const left = x + 62, right = x + w - 16, top = y + 56, bottom = y + h - 43;
          const maxAngle = 1.1 * Math.max(0.12, ...history.map((v) => Math.abs(v.theta)), ...history.map((v) => Math.abs(v.r)));
          const start = Math.max(0, s.t - 12), end = Math.max(12, s.t);
          const mapX = (time: number) => left + ((time - start) / (end - start)) * (right - left);
          const mapY = (angle: number) => (top + bottom) / 2 - (angle / maxAngle) * (bottom - top) / 2;
          p.noStroke(); p.fill('#d7e2ef'); p.textSize(12); p.textAlign(p.LEFT, p.BASELINE);
          p.text('Angle and reference', x + 14, y + 19);
          p.stroke('#5de1c1'); p.strokeWeight(2); p.line(x + 14, y + 35, x + 33, y + 35);
          p.noStroke(); p.fill('#5de1c1'); p.textSize(11); p.text('θ(t)', x + 39, y + 39);
          p.stroke('#ffb35c'); setLineDash([5, 4]); p.line(x + 99, y + 35, x + 118, y + 35); setLineDash([]);
          p.noStroke(); p.fill('#ffb35c'); p.text('r(t)', x + 124, y + 39);
          p.stroke('#354762'); p.strokeWeight(1); p.noFill(); p.rect(left, top, right - left, bottom - top);
          p.line(left, mapY(0), right, mapY(0));
          p.noStroke(); p.fill('#aebbd0'); p.textSize(10); p.textAlign(p.RIGHT, p.CENTER);
          [maxAngle, 0, -maxAngle].forEach(value => p.text(Number(value.toPrecision(2)).toString(), left - 7, mapY(value)));
          p.textAlign(p.CENTER, p.TOP);
          [start, (start + end) / 2, end].forEach(time => p.text(time.toFixed(1), mapX(time), bottom + 5));
          p.fill('#d7e2ef'); p.textSize(12); p.textAlign(p.CENTER, p.CENTER);
          p.text('Time t (s)', (left + right) / 2, y + h - 12);
          p.push(); p.translate(x + 15, (top + bottom) / 2); p.rotate(-p.HALF_PI); p.text('θ, r (rad)', 0, 0); p.pop();
          if (history.length >= 2) {
            p.stroke('#5de1c1'); p.strokeWeight(2.3); p.noFill(); p.beginShape(); history.forEach((v) => p.vertex(mapX(v.t), mapY(v.theta))); p.endShape();
            p.stroke('#ffb35c'); p.strokeWeight(1.5); setLineDash([6, 5]); p.beginShape(); history.forEach((v) => p.vertex(mapX(v.t), mapY(v.r))); p.endShape(); setLineDash([]);
          }
          p.pop();
        };
        const drawPhase = (x: number, y: number, w: number, h: number) => {
          const history = simulationRef.current.history;
          p.push();
          roundedRect(x, y, w, h, 12, '#111b2c', '#263653');
          const left = x + 62, right = x + w - 16, top = y + 38, bottom = y + h - 43;
          const thetaScale = 1.1 * Math.max(0.12, ...history.map((v) => Math.abs(v.theta)));
          const omegaScale = 1.1 * Math.max(0.2, ...history.map((v) => Math.abs(v.omega)));
          const mapX = (theta: number) => (left + right) / 2 + theta / thetaScale * (right - left) / 2;
          const mapY = (omega: number) => (top + bottom) / 2 - omega / omegaScale * (bottom - top) / 2;
          p.noStroke(); p.fill('#d7e2ef'); p.textSize(12); p.textAlign(p.LEFT, p.BASELINE); p.text('Phase portrait', x + 14, y + 20);
          p.stroke('#354762'); p.strokeWeight(1); p.noFill(); p.rect(left, top, right - left, bottom - top);
          p.line(mapX(0), top, mapX(0), bottom); p.line(left, mapY(0), right, mapY(0));
          p.noStroke(); p.fill('#aebbd0'); p.textSize(10); p.textAlign(p.RIGHT, p.CENTER);
          [omegaScale, 0, -omegaScale].forEach(value => p.text(Number(value.toPrecision(2)).toString(), left - 7, mapY(value)));
          p.textAlign(p.CENTER, p.TOP);
          [-thetaScale, 0, thetaScale].forEach(value => p.text(Number(value.toPrecision(2)).toString(), mapX(value), bottom + 5));
          p.fill('#d7e2ef'); p.textSize(12); p.textAlign(p.CENTER, p.CENTER);
          p.text('Angle θ (rad)', (left + right) / 2, y + h - 12);
          p.push(); p.translate(x + 15, (top + bottom) / 2); p.rotate(-p.HALF_PI); p.text('ω = θ̇ (rad/s)', 0, 0); p.pop();
          if (history.length >= 2) {
            p.stroke('#8ca8ff'); p.strokeWeight(2); p.noFill(); p.beginShape();
            history.forEach((v) => p.vertex(mapX(v.theta), mapY(v.omega))); p.endShape();
          }
          p.pop();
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
          const currentGeometry = () => pendulumGeometry(p.width, p.height, paramsRef.current.L, paramsRef.current.m, simulationRef.current.theta);
          const moveBob = ({ x, y }: { x: number; y: number }) => {
            const { pivotX, pivotY } = currentGeometry();
            simulationRef.current.theta = clamp(Math.atan2(x - pivotX, -(y - pivotY)), -MAX_DISPLAY_ANGLE, MAX_DISPLAY_ANGLE);
            simulationRef.current.omega = 0;
            simulationRef.current.history = [];
          };
          element.addEventListener('pointerdown', (event) => {
            if (event.button !== 0 || activePointer !== null) return;
            const point = position(event);
            if (!hitsPendulum(point, currentGeometry())) return;
            resumeBrowser();
            activePointer = event.pointerId;
            dragging = true;
            element.style.cursor = 'grabbing';
            element.setPointerCapture(event.pointerId);
            moveBob(point);
            event.preventDefault();
          }, { signal: pointerEvents.signal });
          element.addEventListener('pointermove', (event) => {
            if (activePointer === null) {
              element.style.cursor = hitsPendulum(position(event), currentGeometry()) ? 'grab' : 'default';
              return;
            }
            if (event.pointerId !== activePointer) return;
            moveBob(position(event));
            event.preventDefault();
          }, { signal: pointerEvents.signal });
          const endDrag = (event: PointerEvent) => {
            if (event.pointerId !== activePointer) return;
            activePointer = null;
            dragging = false;
            element.style.cursor = hitsPendulum(position(event), currentGeometry()) ? 'grab' : 'default';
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
            const elapsed = Math.min(p.deltaTime / 1000, 0.05) * q.speed;
            if (matlabReplayRef.current) {
              const sample = sampleMatlabResult(matlabReplayRef.current, s.t + elapsed);
              Object.assign(s, { t: sample.t, theta: sample.theta, omega: sample.omega });
              if (!s.history.length || s.t - s.history[s.history.length - 1].t >= 1 / 45) {
                s.history.push({ t: s.t, theta: s.theta, omega: s.omega, r: sample.reference, u: sample.control });
                while (s.history.length > 2 && s.history[0].t < s.t - 12) s.history.shift();
              }
              if (s.t >= matlabReplayRef.current.duration) { s.running = false; setRunning(false); }
            } else {
              s.accumulator += elapsed;
              const dt = 1 / 240;
              while (s.accumulator >= dt) { integrate(dt); s.accumulator -= dt; }
            }
          }
          const replay = matlabReplayRef.current ? sampleMatlabResult(matlabReplayRef.current, s.t) : null;
          const external = replay?.disturbance ?? q.disturbance + (s.t < s.pulseEndsAt ? s.pulse : 0);
          const control = replay?.control ?? controller(s.theta, s.omega, q); const totalForce = control + external; const error = q.reference - s.theta;
          if (p.millis() - lastUiUpdate > 80) {
            lastUiUpdate = p.millis(); setSnapshot({ t: s.t, theta: s.theta, omega: s.omega, error, control, disturbance: external, totalForce });
          }

          p.background('#08111f'); const width = p.width; const height = p.height; const sceneWidth = width * 0.59;
          p.stroke('#15243a'); p.strokeWeight(1);
          for (let gx = 0; gx < sceneWidth; gx += 42) p.line(gx, 0, gx, height);
          for (let gy = 0; gy < height; gy += 42) p.line(0, gy, sceneWidth, gy);
          const { groundY, pivotX, pivotY, cartWidth, cartHeight, rodLength, bobRadius, displayTheta, bobX, bobY } = pendulumGeometry(width, height, q.L, q.m, s.theta);
          p.stroke('#8291a8'); p.strokeWeight(2); p.line(24, groundY + 18, sceneWidth - 24, groundY + 18);
          p.fill('#1c3655'); p.stroke('#5b84b5'); p.strokeWeight(2); p.rect(pivotX - cartWidth / 2, groundY - cartHeight, cartWidth, cartHeight, 8);
          p.fill('#0b1019'); p.stroke('#8aa0bd'); p.circle(pivotX - cartWidth * 0.3, groundY + 14, 30); p.circle(pivotX + cartWidth * 0.3, groundY + 14, 30);
          p.stroke('#d7e2ef'); p.strokeWeight(6); p.line(pivotX, pivotY, bobX, bobY);
          p.fill('#ffb35c'); p.stroke('#ffe0ad'); p.strokeWeight(2); p.circle(bobX, bobY, 2 * bobRadius);
          p.fill('#08111f'); p.circle(pivotX, pivotY, 10);
          p.stroke('#52627a'); p.strokeWeight(1.5); setLineDash([5, 5]); p.line(pivotX, pivotY, pivotX, pivotY - rodLength * 0.62); setLineDash([]);
          p.noFill(); p.stroke('#5de1c1'); p.strokeWeight(2);
          if (Math.abs(displayTheta) > 1e-4) p.arc(pivotX, pivotY, 88, 88, -p.HALF_PI + Math.min(0, displayTheta), -p.HALF_PI + Math.max(0, displayTheta));
          p.fill('#5de1c1'); p.noStroke(); p.textSize(14); p.text(`θ ${formatSigned(s.theta, 3)} rad`, pivotX + 17, pivotY - 49);
          drawArrow(pivotX, groundY - cartHeight * 0.52, clamp(totalForce * 22, -sceneWidth * 0.22, sceneWidth * 0.22), '#ff6b63');
          p.fill('#ff8a82'); p.noStroke(); p.textSize(13); p.textAlign(p.CENTER); p.text(`total force ${formatSigned(totalForce, 3)} N`, pivotX, groundY - cartHeight - 13); p.textAlign(p.LEFT);
          p.fill('#d7e2ef'); p.noStroke(); p.textSize(17); p.text('PD inverted-pendulum state lab', 24, 31);
          p.fill('#8394ad'); p.textSize(12); p.text('drag mass/rod · live controls · force pulses', 24, 51);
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
  }, [resumeBrowser]);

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
          <div className="simulation-source"><span>{simulationSource === 'matlab' ? 'Source: MATLAB/Simulink result replay' : 'Source: browser simulation'}</span>{simulationSource === 'matlab' && <button type="button" onClick={resumeBrowser}>Return to browser simulation</button>}</div>
        </div>

        <aside className="control-panel">
          <div className="control-actions"><button type="button" className="primary-action" onClick={toggleRunning}>{running ? 'Pause simulation' : 'Resume simulation'}</button><button type="button" onClick={resetSimulation}>Reset</button></div>
          <SystemDiagram parameters={params} initialState={{ theta: snapshot.theta, omega: snapshot.omega }} onReplay={replayMatlab} />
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

