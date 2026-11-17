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

Drag either the orange mass or the pendulum rod to set the angle. While held,
the simulation follows your pointer and sets angular velocity to zero. On release,
it continues from that state if playback was running, or stays paused if paused.
The mass and rod are kept below the readout panels so they remain visible and
reachable. A hand cursor identifies the areas you can grab. Pointer capture keeps
the drag active when the pointer leaves the canvas; controls and readouts cannot
initiate a drag.

Use **System block diagram** below Pause/Reset to open the feedback-loop popup.
It shows the ideal PD controller, disturbance summing junction, signed pendulum
transfer function, and unity negative feedback, with the current parameter values.
Close it with the Close button, Escape, or a click outside the popup. Playback
keeps its current running/paused state. On a narrow screen, scroll the diagram
sideways to see the complete loop.

## Checks

```bash
pnpm test
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

