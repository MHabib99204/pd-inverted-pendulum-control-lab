# Windows MATLAB / Simulink bridge

This first connection sends the lab's current parameters and initial angle/angular
velocity to **installed MATLAB**, runs a temporary copy of the real Simulink
model, returns logged signals as JSON, and replays them in the animation.
It does not replace MATLAB with a browser solver for that run.

## Run the exported Windows bundle

1. Extract the complete bundle on the Windows computer with MATLAB installed.
2. Install Node.js **22.13 or newer** if necessary. The exported bundle needs no
   `npm install`, Python, MATLAB Compiler, or MATLAB Engine for Python.
3. Double-click **Start MATLAB Lab.cmd**, and leave its terminal open.
4. Open **http://127.0.0.1:8765/** in Chrome or Edge on that same computer.
5. Open **System block diagram → Check MATLAB & toolboxes**. This starts MATLAB
   in batch mode and reports installed products and license availability.
6. Click **Run Simulink**, wait for completion, then **Replay MATLAB result in
   animation**. The animation's source label changes to MATLAB/Simulink replay.

The cloud workspace and a downloaded HTML preview cannot directly execute a
Windows MATLAB installation. Use the address printed by the local launcher.

MATLAB and Simulink are required for this operation. Control System Toolbox is
reported for future Nyquist/root-locus features; those buttons are not implemented
in this first connection. Launch MATLAB normally once first if it still needs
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

## Verification and its limit

The Node/API and browser tests use explicitly labeled **test fixtures** because
the cloud environment has no MATLAB installation. They verify transport,
validation, error handling, result plotting and replay; they do not verify that
MATLAB compiled or executed the model.

On the licensed Windows installation, run this actual Simulink regression:

```matlab
cd matlab-simulink
results = runtests('tests/test_lab_bridge.m');
table(results)
```

It compares the exported regulation response and angular velocity against the
analytical solution. Completing that test and the first successful app run is the
remaining installation-dependent validation.
