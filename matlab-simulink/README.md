# General PD closed loop for the inverted pendulum

This folder contains a real Simulink implementation of

$$
\ddot\theta=\frac{g}{L}\theta-\frac{1}{mL}u
$$

with the ideal PD controller

$$
e=r-\theta, \qquad u=K_p e+K_d\dot e.
$$

For an introduction suitable for a project demonstration, see the
[project overview](../PROJECT_OVERVIEW.md). The default app workflow runs this
model in [MATLAB Online](../matlab-online/README.md) through job/result files.

## Files

- `pd_inverted_pendulum_closed_loop.slx`: generated Simulink model.
- `build_pd_closed_loop.m`: reproducibly rebuilds the model.
- `analyze_and_simulate_pd.m`: derives the matrices, calculates poles, runs the simulation, and saves verification outputs.
- `generate_control_analysis_plots.m`: calculates `G`, `Cpd`, `Loop`, and `T`, then exports the open-loop Nyquist and Bode plots and the fixed-zero PD root locus.
- `verification_results.txt`: numerical matrix and stability verification using the default parameters.
- `pd_closed_loop_response.png`: default regulation response.
- `nyquist_open_loop.png`: Nyquist plot of `Loop = Cpd*G`.
- `bode_open_loop.png`: open-loop gain and phase plots.
- `root_locus_pd.png`: root locus for `Cpd = -K*(s+z)`, with the selected poles marked.
- `create_pd_real_time_video.m`: simulates the model and creates a labeled real-time physical animation.
- `pd_closed_loop_real_time.mp4`: 10-second, 30-fps animation of the pendulum, control force, states, I/O, and live plots.
- `pendulum_lab_online.m`: reads a captured Online job and writes its unique
  `.result.json` under `online-results/`.
- `pendulum_lab_run.m`: runs Simulink from captured parameters/initial states and
  exports logged angle, angular velocity, control force, reference and disturbance.
- `pendulum_lab_capabilities.m`: checks MATLAB/toolbox availability and licenses.
- `pendulum_lab_analyze.m`: produces the selected native Bode, Nyquist, root-locus
  plot or Routh calculation independently of a time simulation.
- `pendulum_lab_routh.m`: calculates the second-order Routh table and boundary cases.
- `tests/`: seven native regression tests covering simulation, analyses and the
  Online adapter.

## State-space definitions

The plant state is

$$
x=\begin{bmatrix}\theta&\dot\theta\end{bmatrix}^{T}, \qquad y=\theta.
$$

The open-loop matrices are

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
A_{cl}=\begin{bmatrix}
0&1\\
g/L+K_p/(mL)&K_d/(mL)
\end{bmatrix},
$$

$$
B_{cl}=\begin{bmatrix}
0&0\\
-K_p/(mL)&-K_d/(mL)
\end{bmatrix},\quad
C_{cl}=\begin{bmatrix}1&0\end{bmatrix},\quad
D_{cl}=\begin{bmatrix}0&0\end{bmatrix}.
$$

Under the selected sign convention, asymptotic stability requires

$$
K_p<-mg,\qquad K_d<0.
$$

## Run it

In MATLAB, change to this folder and run:

```matlab
build_pd_closed_loop
results = analyze_and_simulate_pd(true);
create_pd_real_time_video;
open_system('pd_inverted_pendulum_closed_loop.slx')
```

The default parameters are stored in the model workspace:

```matlab
m      = 1.0;
L      = 1.0;
g      = 9.81;
Kp     = -19.62;
Kd     = -4.0;
theta0 = 0.10;
omega0 = 0.0;
rFinal = 0.0;
tStep  = 1.0;
Tstop  = 10.0;
```

These defaults demonstrate regulation from an initial angular displacement of
`0.10 rad` to the upright equilibrium. To test command tracking, change
`rFinal` in the model workspace to a nonzero small angle.

The app's job runner takes its parameters from the captured job, rather than
from manual edits to an open model workspace. Each app simulation holds the
captured reference and disturbance constant from its starting state. Dragging or
changing sliders later does not modify that already captured MATLAB run.

## Verification

The supplied MATLAB Online report contains **7 passed, 0 failed, 0 incomplete**.
The later targeted `testActualSimulinkRegulation` rerun also passed (1 passed,
0 failed, 0 incomplete). See the [evidence report](../verification/matlab-online-2026-11-18.md)
for what was checked and the limits of the uploaded outputs.

Before running simulation jobs or native tests, save and close an already loaded
`pd_inverted_pendulum_closed_loop` model. The batch adapter deliberately raises
`PendulumLab:ModelLoaded` instead of replacing an open model. Use the
[guarded test instructions](../matlab-online/README.md#repeat-the-native-tests-safely)
to stop if there are unsaved changes.

The derivative path is ideal because it implements the assignment's exact
controller `Kp + Kd*s`. A physical implementation normally uses a filtered
derivative to reduce noise amplification and derivative kick.

