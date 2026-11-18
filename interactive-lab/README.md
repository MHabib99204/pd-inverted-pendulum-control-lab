# Interactive PD Pendulum State Lab

This browser simulation provides a qualitative, real-time view of the same linearized inverted-pendulum plant and PD controller used by the MATLAB/Simulink model.

See the [project overview](../PROJECT_OVERVIEW.md) for a presentation walkthrough.
The current pendulum lab is complete within its documented scope; the
[verification report](../verification/matlab-online-2026-11-18.md) records the
seven passing native MATLAB tests and successful targeted Simulink rerun.

## Run locally

```bash
pnpm install
pnpm dev
```

Open the local URL shown in the terminal. Use the controls to change the plant and controller parameters during simulation, apply force pulses, drag the pendulum bob, pause/reset the state, and record a WebM animation.

The visualization is intended for intuition and teaching. Use the MATLAB/Simulink implementation for formal numerical analysis and verification.

## Reading the graph axes

Axis names sit beside their respective axes, with units; series legends are
separate from axis labels. The live plots also show numerical scale values.

| Graph | Horizontal axis (x) | Vertical axis (y) |
| --- | --- | --- |
| Live angle/reference trace | Time t (s), showing the latest 12 seconds after the initial window | Angle θ and reference r (rad) |
| Live phase portrait | Angle θ (rad) | Angular velocity ω = θ̇ (rad/s) |
| Returned MATLAB/Simulink time response | Time t (s) | Angle θ and reference r (rad) |
| Bode | Logarithmic angular frequency ω (rad/s) | Gain magnitude (dB) above; phase (degrees) below |
| Nyquist | Real part Re[L(jω)] | Imaginary part Im[L(jω)] |
| Root locus | Real part σ = Re(s) (1/s) | Imaginary part ω = Im(s) (rad/s) |

The MATLAB analysis view adds a visible Horizontal (x) / Vertical (y) key above
the returned image, including when loading an existing result file. On narrow
screens the returned time-response plot can be scrolled horizontally to keep its
axis labels readable. These display changes do not change the simulation,
MATLAB calculations or result-file format.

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

## Run calculations in MATLAB Online

The app now defaults to **MATLAB Online · file transfer**. Use `pnpm export:online`
for a self-contained browser app and the uploadable MATLAB scripts; see
[MATLAB Online instructions](../matlab-online/README.md). Its buttons download
captured jobs, which run in your signed-in Online session. Load the exported
result to view the analysis or optionally replay the logged simulation.

## Optional connection to installed MATLAB on Windows

For the original desktop connection, select **MATLAB environment → Desktop
MATLAB · local bridge** in the diagram popup, then follow the steps below.

The diagram popup also contains **Check MATLAB & toolboxes**, **Run Simulink**,
and a returned-response plot with **Replay MATLAB result in animation**.
Use the exported local bridge on the computer where MATLAB is installed:

```bash
pnpm export:matlab
```

Then open `release/matlab-lab/Start MATLAB Lab.cmd` on Windows and browse to
`http://127.0.0.1:8765/`. See [the bridge instructions](../matlab-bridge/README.md).
The cloud dev server and standalone HTML alone cannot reach Windows MATLAB.

The first bridge operation is a batch simulation with a fixed reference and held
disturbance. Replay displays the returned MATLAB signals and is labeled separately
from the browser simulation. Changing physical/controller parameters, dragging or
applying a pulse exits replay; run Simulink again to get a new MATLAB result.

The same popup has independent **Bode gain / phase**, **Plot Nyquist**, **Plot root
locus**, and **Routh–Hurwitz table** buttons. Choose current settings or the last
successful Simulink run's settings. MATLAB exports the plots, including axis
ticks and units, as downloadable PNGs. Bode uses ω in rad/s; Nyquist uses the
complex loop-response plane; root locus uses the s=σ+jω plane. Root locus sweeps
a multiplier α on both selected PD gains, with α=1 marking the current controller.
Plots require Control System Toolbox; the Routh table requires only MATLAB.
See the bridge instructions for frequency/gain ranges and boundary-case handling.

## Checks

```bash
pnpm test
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

