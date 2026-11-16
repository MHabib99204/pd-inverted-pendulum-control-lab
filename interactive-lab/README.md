# Interactive PD Pendulum State Lab

This browser simulation provides a qualitative, real-time view of the same linearized inverted-pendulum plant and PD controller used by the MATLAB/Simulink model.

## Run locally

```bash
pnpm install
pnpm dev
```

Open the local URL shown in the terminal. Use the controls to change the plant and controller parameters during simulation, apply force pulses, drag the pendulum bob, pause/reset the state, and record a WebM animation.

The visualization is intended for intuition and teaching. Use the MATLAB/Simulink implementation for formal numerical analysis and verification.

The local app runs without `.openai/hosting.json`. When that optional file exists,
the existing Sites/Cloudflare publishing integration is enabled. Malformed hosting
configuration still reports an error.

## Controller and interactions

The reference slider defines piecewise-constant commands. Each reference step
applies the exact ideal PD velocity jump `Δomega = -Kd*Δr/(m*L)` on the next
simulation step. The force display shows the finite force between steps; it does
not represent the instantaneous derivative impulse as a finite force. While
paused, reference steps wait until playback resumes. Reset initializes the state
at the selected reference without adding a new reference step.

Drag the bob itself to reposition it. Pointer capture keeps the drag active when
the pointer leaves the canvas; controls and readouts cannot initiate a drag.

## Checks

```bash
pnpm test
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

