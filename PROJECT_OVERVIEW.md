# PD Inverted-Pendulum Control Lab — project overview

## What the project does

The project is an interactive control-systems teaching lab. It shows how an ideal
proportional–derivative (PD) controller can stabilize a pendulum near its upright
equilibrium, and connects what the viewer sees to equations, time responses and
classical control analyses.

The browser provides immediate interaction. MATLAB/Simulink runs the mathematical
model and produces numerical results and native control-analysis plots. The
current pendulum lab is complete within the scope described here; the planned
bonus project will use a separate system model.

## Illustrated diagrams

The [diagram guide](docs/diagrams/README.md) includes the system geometry and
forces, closed-loop PD feedback, expanded controller/plant, and MATLAB Online
workflow. Use the [four-page PDF](docs/diagrams/pendulum-project-diagrams.pdf) as
a handout or the individual SVG/PNG figures in a presentation.

![System geometry and equivalent force diagram](docs/diagrams/system-and-forces.svg)

![Closed-loop PD block diagram](docs/diagrams/pd-feedback-loop.svg)

## What a viewer can explore

- Drag the mass or rod to change the pendulum angle. While held, angular velocity
  is zero; release continues from that state according to the playback setting.
- Change gravity, length, mass, proportional/derivative gains, reference angle
  and disturbance; apply a force pulse and observe the response.
- Pause, reset, change playback speed, inspect angle/angular velocity/control
  force, follow time traces and the phase portrait, or record the browser animation.
- Open the system block diagram to see the controller, plant, disturbance and
  feedback path with current parameters.
- Run a captured simulation in MATLAB Online, load its response and optionally
  replay the actual returned signals in the animation.
- Request Bode, Nyquist, root-locus and Routh–Hurwitz results independently of a
  time simulation.

## Model and controller

The angle model is linearized about the upright position. With control input
`u` and external disturbance `d`, the implemented equation is

$$
\ddot\theta=\frac{g}{L}\theta-\frac{u+d}{mL},\qquad
e=r-\theta,\qquad u=K_p e+K_d\dot e.
$$

Here `theta` is angle in radians, `omega = theta_dot` is angular velocity in rad/s,
`r` is the reference angle, and `m`, `L` and `g` are the model's mass, length and
gravity parameters. The state is `[theta, omega]`.

The signed plant, controller and closed-loop characteristic polynomial are

$$
G(s)=\frac{-1}{mLs^2-mg},\qquad C(s)=K_p+K_ds,
\qquad \Delta(s)=mLs^2-K_ds-(mg+K_p).
$$

For positive mass and length, asymptotic stability under this sign convention
requires **Kp < −mg** and **Kd < 0**. The negative gains follow from the chosen
input direction. A controller must be interpreted together with that direction.

The verified default regulation case uses `m = L = 1`, `g = 9.81`,
`Kp = -19.62`, `Kd = -4`, initial angle `0.10 rad`, zero initial angular velocity,
and zero reference/disturbance. It gives

$$
\Delta(s)=s^2+4s+9.81,\qquad s\approx-2\pm j\,2.410394.
$$

Both poles lie in the left half-plane, so this linear model returns toward its
upright equilibrium after a small initial displacement.

## What the analysis options show

| Option | Result and axes | Purpose |
| --- | --- | --- |
| Simulink simulation | Time response from the captured initial state and parameters. | Observe the transient motion and control effort. |
| Bode gain / phase | Logarithmic omega in rad/s; gain in dB and phase in degrees. | Explore how the open loop responds across frequency. |
| Nyquist | Real versus imaginary parts of the open-loop response at s=j omega, with the critical point −1. | Examine the complex frequency response. |
| Root locus | s-plane: real part sigma and imaginary part omega. A multiplier alpha varies both selected PD gains; alpha=1 is the chosen controller. | Explore how the closed-loop poles move as controller strength changes. |
| Routh–Hurwitz table | Full characteristic polynomial, Routh array, first-column signs and pole counts. | Classify stability, including the implemented boundary cases. |

MATLAB produces the analysis results; the app displays the returned plots/tables.
Plots can be enlarged and downloaded. Analyses can use current app parameters or
the settings captured by the last imported simulation.

## How MATLAB Online fits into the app

The default workflow uses explicit file transfer:

1. Set the app parameters; pause if a particular starting state is required.
2. Open **System block diagram** and download the chosen `.job.json`.
3. Upload it to MATLAB Drive. From the supplied `matlab-simulink` folder in
   MATLAB Online, run `pendulum_lab_online` and select the job.
4. Download the generated `.result.json` from `online-results`.
5. In the lab, choose **Load MATLAB Online result**. View the response, plot or
   table. Replaying a simulation in the animation is optional.

For another experiment, change the settings and create a new job. A job captures
its settings when downloaded; later mouse movements do not alter that run.
Downloading a job prepares it for MATLAB execution. Signing in to MATLAB Online
does not create an automatic live connection to the app.

The browser animation runs without a MATLAB installation. The Online calculation
path needs licensed MATLAB; simulation also needs Simulink, and frequency/root-locus
plots need Control System Toolbox. Routh calculations need MATLAB only. The
exported Online app needs no Node.js or CMD launcher. A separate optional bridge
supports installed Windows MATLAB.

## Suggested demonstration

1. Explain the upright equilibrium and show the default gains and state readouts.
2. Drag the mass slightly, release it and show the resulting motion and traces.
3. Change a gain or apply a pulse, describe the changed response, then restore
   the original settings.
4. Open the feedback block diagram and identify the reference, error, controller,
   plant, output and disturbance.
5. Capture a paused state, run its Online simulation, load the result and optionally
   replay it. Explain that this is the returned MATLAB trajectory.
6. Show Bode, Nyquist, root locus and the Routh table for the same parameter set.
   Keep previously downloaded result files available to shorten a live presentation.

## Verification and scope

The supplied native MATLAB Online CSV reports **7 passed, 0 failed, 0 incomplete**.
A later targeted Simulink rerun also passed: **1 passed, 0 failed, 0 incomplete**.
The tests cover numerical regulation against an analytical solution, native plot
exports, controller/boundary cases, and the Online file adapter. Separate cloud
checks cover browser behavior, validation, builds and exports. See the
[verification report](verification/matlab-online-2026-11-18.md) for evidence and
inspection limits.

The model describes linearized angle dynamics with a fixed visual cart and an
ideal derivative controller. Large-angle interaction is illustrative; this model
does not establish full nonlinear behavior, cart motion, actuator limits or noisy
sensor performance. Each MATLAB app run holds the captured reference and
disturbance constant. Nyquist/root-locus images show finite sweeps, and should be
read with their ranges and stability calculations.

## Further reading

- [MATLAB Online user guide](matlab-online/README.md)
- [Mathematical model and MATLAB scripts](matlab-simulink/README.md)
- [Interactive controls](interactive-lab/README.md)
- [Implementation and verification status](PROJECT_STATUS.md)
- [Optional Windows bridge](matlab-bridge/README.md)
