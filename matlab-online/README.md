# MATLAB Online workflow

This workflow runs the real model and analyses in your own MATLAB Online session.
The interactive lab defaults to **MATLAB Online · file transfer**. No Windows
MATLAB installation, local Node bridge, CMD window or localhost URL is needed.

The current Online workflow has been exercised successfully: the user confirmed
simulation and all four analyses, the supplied native report contains seven
passing MATLAB tests, and a later targeted Simulink rerun also passed. See the
[verification report](../verification/matlab-online-2026-11-18.md) for evidence
and the [project overview](../PROJECT_OVERVIEW.md) for a presentation walkthrough.

The app downloads a job containing captured settings. You upload it to MATLAB
Drive and run the supplied MATLAB function. Load its result file back into the
lab to view the plot/table or replay the simulated motion. Downloading a job does
not execute MATLAB. Signing in to MATLAB Online does not create an automatic
connection to the custom lab.

## First-time setup

1. Extract the MATLAB Online ZIP. Open `index.html` in your browser. The lab and
   animation run locally in the browser; calculation jobs run in MATLAB Online.
2. Sign in at [MATLAB Online](https://matlab.mathworks.com/) with the university
   account that has your MATLAB, Simulink and Control System Toolbox access.
   The app does not collect your email, password or MathWorks session cookies.
3. Upload the package's `matlab-simulink` folder to MATLAB Drive. Alternatively,
   upload the entire ZIP through MATLAB Drive, extract it using `unzip`, then
   open the extracted `matlab-simulink` folder in MATLAB Online.
4. Run a toolbox-check job as described below. This checks which products are
   actually installed/licensed in that Online session.

If you uploaded a ZIP named `pendulum-matlab-online.zip` to your MATLAB Drive
current folder, an example extraction command is:

```matlab
unzip('pendulum-matlab-online.zip', 'PD-Pendulum-Online')
cd('PD-Pendulum-Online/matlab-simulink')
pendulum_lab_online('../check-matlab-online.job.json')
```

Do not upload or run the Windows `.cmd` launcher in MATLAB Online.

## Run a calculation

1. Open **System block diagram** in the lab. Leave **MATLAB environment** set to
   **MATLAB Online · file transfer**.
2. Choose **Download toolbox check job**, **Download Simulink job**, or one of
   the four analysis jobs. The download captures settings at that moment.
   Pause first if you want a fixed simulation starting angle/angular velocity.
3. Upload that `.job.json` file from your browser's Downloads folder to MATLAB
   Drive. MATLAB Online cannot read your computer's Downloads folder directly.
4. In MATLAB Online, with the supplied `matlab-simulink` folder current, run:

```matlab
pendulum_lab_online
```

Choose the uploaded job in the MATLAB file picker. Or provide its path directly:

```matlab
resultFile = pendulum_lab_online('/MATLAB Drive/path/to/your.job.json');
```

5. MATLAB prints the generated path under `matlab-simulink/online-results`.
   Download that `.result.json` file from MATLAB Drive.
6. In the lab click **Load MATLAB Online result** and choose the downloaded
   result. The app validates the response and checks that its parameters and
   initial conditions agree with the captured job.

Toolbox checks show availability. Simulation results show the time response and
an optional **Replay MATLAB result in animation** button. Analysis results show
the native MATLAB plot or Routh table. PNG plots can be enlarged and downloaded.
Result files can be loaded again after reloading the app; keeping the original
browser session open is not required. Retain downloaded results if you need them.

Repeat by changing settings and downloading a new job. Analysis does not require
a previous simulation. After importing a simulation, the analysis source defaults
to its captured settings; choose **Current app settings** to analyze new sliders.
Online runs are jobs with constant reference/disturbance, not a live Simulink
session following mouse movements. All calculations remain MATLAB/Simulink.
Close an already loaded pendulum model before a simulation job; the batch helper
refuses to overwrite an open model and its unsaved changes.

## Requirements and model meaning

- Toolbox checks and Routh tables need MATLAB.
- Simulation needs Simulink. Frequency plots and root locus need Control System
  Toolbox. Signing in alone does not prove that all products are licensed.
- Bode: logarithmic omega in rad/s, gain in dB, phase in degrees. Nyquist: complex
  open-loop response plane. Root locus: s=sigma+j*omega plane, varying a multiplier
  on both selected PD gains. The characteristic polynomial retains internal modes.
- The helper invokes only fixed lab entry points from validated job metadata.
  It never evaluates code supplied in job files. Repeated runs preserve old outputs.
- No automated browser control, passwords, server deployment or account linking
  is required by this file-transfer workflow.

The original desktop bridge remains available under **Desktop MATLAB · local
bridge** if needed. Its setup is separate from MATLAB Online.

## Build the exported app

From the source repository:

```bash
cd interactive-lab
pnpm export:online
```

The resulting `release/matlab-online-lab` is self-contained. No npm/Node install
is needed by someone using the exported app.

## Repeat the native tests safely

In MATLAB Online, from the supplied `matlab-simulink` folder, prepare the model
session before testing. If the pendulum model has unsaved changes, this code
stops: save them in Simulink and rerun the commands. It closes only the named,
saved model, leaving other models alone.

```matlab
model = 'pd_inverted_pendulum_closed_loop';
if bdIsLoaded(model)
    assert(strcmp(get_param(model, 'Dirty'), 'off'), ...
        'Save your pendulum model changes first, then rerun these commands.');
    close_system(model, 0);
end
results = runtests({'tests/test_lab_bridge.m', 'tests/test_lab_analysis.m', 'tests/test_lab_online.m'});
table(results)
assert(~isempty(results) && all([results.Passed]), ...
    'Some MATLAB tests failed or were skipped.');
```

The expected result for the supplied suite with the required licensed products
is **7 passed, 0 failed, 0 incomplete**. Contract/browser fixture checks in the
coding environment are separate from these actual MATLAB tests.

### If MATLAB reports `PendulumLab:ModelLoaded`

The simulation adapter protects a model that is already loaded from being
replaced. Save any edits, then use the guarded preparation above. To rerun only
the previously blocked simulation test, replace the `runtests` call with:

```matlab
bridgeResult = runtests('tests/test_lab_bridge.m');
table(bridgeResult)
assert(~isempty(bridgeResult) && all([bridgeResult.Passed]), ...
    'The Simulink test failed or was skipped.');
```

The successful targeted rerun supplied by the user reports **1 passed, 0 failed,
0 incomplete** in **3.7100 seconds**. No code change was required for that rerun.
