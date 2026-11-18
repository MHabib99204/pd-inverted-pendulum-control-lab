# Windows MATLAB / Simulink bridge

This connection sends the lab's current parameters and initial angle/angular
velocity to **installed MATLAB**, runs a temporary copy of the real Simulink
model, returns logged signals as JSON, and replays them in the animation.
It also offers independent MATLAB Bode, Nyquist, root-locus and Routh–Hurwitz
analyses. MATLAB computes the results and exports the plot PNGs; the browser
displays them and can download them.

## Run the exported Windows bundle

1. Extract the complete bundle on the Windows computer with MATLAB installed.
2. Install Node.js **22.13 or newer** if necessary. The exported bundle needs no
   `npm install`, Python, MATLAB Compiler, or MATLAB Engine for Python.
3. Double-click **Start MATLAB Lab.cmd**, and leave its terminal open.
4. Open **http://127.0.0.1:8765/** in Chrome or Edge on that same computer.
5. Open **System block diagram → Check MATLAB & toolboxes**. This starts MATLAB
   in batch mode and reports installed products and license availability.
   The app defaults to MATLAB Online; select **MATLAB environment → Desktop
   MATLAB · local bridge** first to use this desktop connection.
6. Click **Run Simulink**, wait for completion, then **Replay MATLAB result in
   animation**. The animation's source label changes to MATLAB/Simulink replay.
   Alternatively, choose any analysis button without a simulation first.

When updating an existing installation, close its bridge terminal first, extract
the complete new ZIP, and start the launcher from the new folder. Refresh the app.

The cloud workspace and a downloaded HTML preview cannot directly execute a
Windows MATLAB installation. Use the address printed by the local launcher.

Simulation needs MATLAB and Simulink. Bode, Nyquist and root locus need MATLAB
and Control System Toolbox, but do not need Simulink. The Routh table needs only
MATLAB. Plotting uses `tiledlayout` and `exportgraphics` (MATLAB R2020a or newer).
Launch MATLAB normally once first if it still needs
activation or a university/network license sign-in.

The bridge detects MATLAB on PATH or under `C:\Program Files\MATLAB\R20xx*`.
For a custom installation, run this in **PowerShell**, substituting its actual path:

```powershell
$env:MATLAB_EXECUTABLE = 'D:\MATLAB\R2026b\bin\matlab.exe'
node --experimental-strip-types matlab-bridge/server.mjs
```

Run the command from the extracted bundle's root. The version above is an example,
not a claim about the installed release. The bridge binds only to `127.0.0.1` and
accepts browser requests from its own origin. Stop it with Ctrl+C.

### Windows temporary-folder locks (EBUSY)

An `EBUSY ... rmdir ... Temp\pendulum-matlab-*` error is a temporary-job cleanup
failure, not a toolbox-license diagnosis. MATLAB helpers or another Windows
process may briefly retain a folder handle after the batch process exits.
The bridge retries removal for up to about three seconds. If the folder stays
locked, it prints a cleanup warning in the terminal and preserves the validated
MATLAB result or the original MATLAB error. Further requests remain available.
The retained folder can be deleted later when unlocked; no unrelated MATLAB
processes are terminated to force cleanup.

## Build from the source repository

```bash
cd interactive-lab
pnpm install --frozen-lockfile
pnpm export:matlab
pnpm matlab:bridge
```

`release/matlab-lab` contains the portable app, Node bridge and MATLAB scripts.
The normal cloud `pnpm dev` command remains the browser-only app; its Vite server
does not expose the MATLAB API.

## What a run means

- The request captures `g, L, m, Kp, Kd, reference, disturbance, theta0, omega0`
  when **Run Simulink** is clicked, and runs for 10 seconds at a 0.01 s output grid.
- Reference and disturbance stay constant throughout this run. Subsequent user
  inputs and momentary browser force pulses are not sent into an ongoing batch.
- The adapter rebuilds the existing model into an isolated job directory, exposes
  its angular-velocity state and adds the held disturbance at the plant input.
  It does not overwrite the repository's SLX model.
- MATLAB runs `ode45` with `RelTol=1e-7`, `AbsTol=1e-9` and a maximum step equal
  to the requested output interval. Simulink's logged states and force are
  resampled onto that grid. Replay only interpolates these returned samples.
- The original Simulink ideal Derivative block is retained. Its numerical startup
  behavior can differ from an analytical impulse at a discontinuous reference.
  This first run uses a constant reference from the initial time, not a reference step.
- Dragging, changing physical/controller parameters or pressing a pulse button
  exits replay into the browser simulation, visibly labeled. Run Simulink again
  to obtain a new MATLAB result. Playback speed and pause remain available in replay.
- One MATLAB batch process runs at a time. Each operation has a three-minute
  timeout. Unstable gains can cause numerical divergence and a reported run failure.

## Independent analysis options

Open **System block diagram → MATLAB analysis** and choose:

| Option | Axes and interpretation |
| --- | --- |
| Bode gain / phase | Logarithmic angular frequency ω in rad/s, gain in dB above, phase in degrees below. Evaluated on s=jω. |
| Plot Nyquist | Re[L(jω)] versus Im[L(jω)], both frequency branches, direction arrows and the critical point −1+j0. Frequency varies along the curve. |
| Plot root locus | s=σ+jω plane: real part σ in 1/s and imaginary part ω in rad/s. Varies a nonnegative multiplier α on the entire selected PD controller. Red markers show α=1. |
| Routh–Hurwitz table | Full second-order characteristic polynomial, Routh array, first-column signs, RHP/imaginary-axis pole counts and boundary-case explanation. |

The **Analyze** dropdown uses current app parameters or the parameters captured
by the last successful Simulink run. Each result labels its source and gains.
ω min/max apply to Bode and Nyquist; α max applies to root locus. All plots can
be viewed at full size and downloaded as MATLAB-exported PNGs.

Frequency plots use the open loop `L(s)=C(s)G(s)`, with
`G(s)=-1/(m*L*s^2-m*g)` and `C(s)=Kd*s+Kp`. The reference transfer is
`T(s)=L(s)/(1+L(s))`. The table and stability labels use the full polynomial
`Δ(s)=m*L*s^2-Kd*s-(m*g+Kp)`, retaining internal modes even with cancellation.
Reference, disturbance and the initial state do not change this linear model's
frequency response or characteristic polynomial.

The Nyquist drawing is a finite frequency sweep, not an automatic encirclement
count or a complete contour around singularities. The root locus is also a finite
α sweep, not an assertion that all branches fit inside the image. A zero controller
has undefined Bode phase and no nontrivial root locus; these cases are explicit.
The Routh implementation handles zero rows, simple origin poles and the double
origin pole (angle drift in this state model) without classifying them as stable.

## Verification

The shared MATLAB scripts have now been exercised in MATLAB Online. The supplied
native CSV reports **7 passed, 0 failed, 0 incomplete**; a later targeted Simulink
rerun also reports **1 passed, 0 failed, 0 incomplete**. The user previously
confirmed a real Windows bridge simulation returned a response graph and replay
button. See the [verification report](../verification/matlab-online-2026-11-18.md)
for the evidence and inspection limits. The full native suite's recorded execution
was in Online; it does not establish that every Windows installation is compatible.

The Node/API and browser tests use explicitly labeled **test fixtures** because
the cloud environment has no MATLAB installation. They verify transport,
validation, error handling, result plotting and replay; they do not verify that
MATLAB compiled or executed the model.

To verify a licensed Windows installation in an existing MATLAB session, save and close the
pendulum model. Use the [guarded preparation](../matlab-online/README.md#repeat-the-native-tests-safely)
to stop if it has unsaved changes; otherwise `PendulumLab:ModelLoaded` protects it
from replacement.

```matlab
cd matlab-simulink
results = runtests('tests/test_lab_bridge.m');
table(results)
analysisResults = runtests('tests/test_lab_analysis.m');
table(analysisResults)
```

The simulation test compares regulation and angular velocity with the analytical
solution. The analysis tests check actual native PNG exports, proportional-only
and zero controllers, plus stable, unstable and boundary-case Routh tables.
These instructions allow a separate check of a desktop installation. Cloud
fixture tests and the supplied native Online test results are distinct evidence.
