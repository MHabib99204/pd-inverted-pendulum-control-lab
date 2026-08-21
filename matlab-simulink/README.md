# General PD closed loop for the inverted pendulum

This folder contains a real Simulink implementation of

\[
\ddot\theta=\frac{g}{L}\theta-\frac{1}{mL}u
\]

with the ideal PD controller

\[
e=r-\theta, \qquad u=K_p e+K_d\dot e.
\]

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

## State-space definitions

The plant state is

\[
x=\begin{bmatrix}\theta&\dot\theta\end{bmatrix}^{T}, \qquad y=\theta.
\]

The open-loop matrices are

\[
A=\begin{bmatrix}0&1\\g/L&0\end{bmatrix},\quad
B=\begin{bmatrix}0\\-1/(mL)\end{bmatrix},\quad
C=\begin{bmatrix}1&0\end{bmatrix},\quad D=0.
\]

For the external input

\[
w=\begin{bmatrix}r&\dot r\end{bmatrix}^{T},
\]

the closed-loop realization is

\[
A_{cl}=\begin{bmatrix}
0&1\\
g/L+K_p/(mL)&K_d/(mL)
\end{bmatrix},
\]

\[
B_{cl}=\begin{bmatrix}
0&0\\
-K_p/(mL)&-K_d/(mL)
\end{bmatrix},\quad
C_{cl}=\begin{bmatrix}1&0\end{bmatrix},\quad
D_{cl}=\begin{bmatrix}0&0\end{bmatrix}.
\]

Under the selected sign convention, asymptotic stability requires

\[
K_p<-mg,\qquad K_d<0.
\]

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

The derivative path is ideal because it implements the assignment's exact
controller `Kp + Kd*s`. A physical implementation normally uses a filtered
derivative to reduce noise amplification and derivative kick.
