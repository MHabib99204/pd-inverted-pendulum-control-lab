# PD Inverted-Pendulum Control Lab

An interactive teaching lab for exploring how a PD controller stabilizes an
inverted pendulum. Drag the mass or rod, change parameters, observe the states,
and use MATLAB/Simulink for simulation and control analysis.

The current pendulum lab is complete within its documented scope. MATLAB Online
job/result file transfer is the default workflow; the Windows bridge remains an
optional desktop mode. All seven native MATLAB tests passed in the supplied
report, and the later targeted Simulink rerun also passed. See
[verification status](PROJECT_STATUS.md) for evidence and coverage limits.

## Documentation

- [Project overview and presentation walkthrough](PROJECT_OVERVIEW.md): purpose,
  features, model, analysis options and a suggested demonstration.
- [System and block diagrams](docs/diagrams/README.md): pendulum geometry and
  forces, PD feedback, expanded controller/plant, and the Online workflow;
  available as SVG, PNG and a four-page PDF.
- [MATLAB Online user guide](matlab-online/README.md): setup, repeated runs and
  troubleshooting.
- [MATLAB/Simulink model guide](matlab-simulink/README.md): equations, scripts and
  default parameters.
- [Verification report](verification/matlab-online-2026-11-18.md): native test
  evidence, the successful rerun and inspection limits.

This repository combines a formal MATLAB/Simulink analysis with an interactive browser visualization of the linearized inverted-pendulum angle dynamics

$$
\ddot{\theta}=\frac{g}{L}\theta-\frac{1}{mL}u.
$$

The ideal PD controller uses

$$
e=r-\theta, \qquad u=K_p e+K_d\dot e.
$$

With this sign convention, stabilization of the upright equilibrium requires

$$
K_p<-mg, \qquad K_d<0.
$$

## Repository contents

- `interactive-lab/`: interactive real-time browser simulation. Change `g`, `L`, `m`, `Kp`, `Kd`, the reference, disturbance, and playback speed while it runs; drag the pendulum bob; apply force pulses; inspect the states, force, phase portrait, and live traces; or record the animation.
- `matlab-simulink/`: the `.slx` model, reproducible model-building and analysis scripts, state-space verification, Nyquist/Bode/root-locus plots, and a labeled MP4 demonstration.
- `matlab-online/`: the default job/result file-transfer workflow for running
  simulations and analyses in a licensed MATLAB Online session.
- `matlab-bridge/`: a local Windows bridge that checks installed MATLAB/toolboxes,
  runs the Simulink model with the lab's selected initial state and parameters,
  and returns logged signals for labeled replay. It also runs independent native
  MATLAB Bode, Nyquist, root-locus and Routh–Hurwitz analyses. See its README for
  setup and desktop-specific verification instructions.

## State-space model

For

$$
x=\begin{bmatrix}\theta&\dot\theta\end{bmatrix}^{T}, \qquad y=\theta,
$$

the plant matrices are

$$
A=\begin{bmatrix}0&1\\g/L&0\end{bmatrix},\quad
B=\begin{bmatrix}0\\-1/(mL)\end{bmatrix},\quad
C=\begin{bmatrix}1&0\end{bmatrix},\quad D=0.
$$

For the external input

$$
w=\begin{bmatrix}r&\dot r\end{bmatrix}^{T},
$$

the closed-loop realization is

$$
A_{cl}=\begin{bmatrix}0&1\\g/L+K_p/(mL)&K_d/(mL)\end{bmatrix},
$$

$$
B_{cl}=\begin{bmatrix}0&0\\-K_p/(mL)&-K_d/(mL)\end{bmatrix},\quad
C_{cl}=\begin{bmatrix}1&0\end{bmatrix},\quad
D_{cl}=\begin{bmatrix}0&0\end{bmatrix}.
$$

## Run the interactive lab

For users of the exported Online bundle, open `index.html` and follow the
[MATLAB Online guide](matlab-online/README.md). No local server is required.

For source development, requirements are Node.js 22.13 or newer and pnpm.

```bash
cd interactive-lab
pnpm install
pnpm dev
```

Then open the local URL shown in the terminal, normally `http://localhost:3000`.

For a self-contained app using your MATLAB Online session, run `pnpm export:online`
from `interactive-lab`. Open the exported `release/matlab-online-lab/index.html`
and follow its job download → MATLAB Online run → result load steps. Users of
the exported app need no Node.js, CMD window or Windows MATLAB installation.

## Run the MATLAB/Simulink model

Requirements: MATLAB, Simulink, and Control System Toolbox.

```matlab
cd matlab-simulink
build_pd_closed_loop
results = analyze_and_simulate_pd(true);
generate_control_analysis_plots
create_pd_real_time_video
open_system('pd_inverted_pendulum_closed_loop.slx')
```

See `matlab-simulink/README.md` for the default parameters and file-by-file details.

For the interactive Windows connection, see [MATLAB bridge setup](matlab-bridge/README.md).
The block-diagram popup can run Simulink and replay its response, or independently
request native MATLAB Bode gain/phase, Nyquist, root-locus plots and a Routh–Hurwitz
table. The analysis buttons do not require a prior time simulation.

## Notes

The model intentionally uses the assignment's ideal derivative controller. In a physical system, the derivative term is normally filtered and actuator saturation, sensor noise, cart travel, and the full nonlinear pendulum dynamics should be included.

