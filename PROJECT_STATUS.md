# Project implementation and verification status

Reviewed on 2026-11-17. The current PD pendulum lab is implemented. The Windows
Simulink connection has been confirmed by the user; final acceptance of the four
native MATLAB analysis options remains pending on that installation.

## Implemented

- Interactive linearized pendulum animation with mass/rod dragging, parameter
  sliders, force pulses, state/force readouts, time traces, phase portrait,
  pause/reset, playback speed and WebM recording.
- Popup feedback block diagram with current parameter values and plant/controller
  equations using the project's negative input sign convention.
- Local Windows MATLAB/toolbox detection and real batch Simulink execution with
  captured parameters, initial angle/angular velocity and constant inputs.
- Returned time-response plot and optional animation replay of actual logged
  MATLAB states and force. MATLAB runs in the background; opening the Simulink
  desktop window is not part of the Run Simulink button.
- Independent native MATLAB Bode gain/phase, Nyquist and root-locus PNG exports,
  full-size viewing/download, and a second-order Routh–Hurwitz table including
  boundary cases. Analyses use current or last-simulation parameter settings.
- Portable Windows export and launcher. Temporary-folder cleanup retries and
  warnings preserve MATLAB results/errors when Windows leaves a folder locked.

## Verification completed in the cloud

| Check | Result |
| --- | --- |
| `pnpm test` | All 25 tests passed. |
| `pnpm lint` | Passed. |
| `pnpm exec tsc --noEmit` | Passed. |
| `pnpm build` | Passed. Existing bundle-size and route-classification notices are informational. |
| `pnpm export:matlab` | Passed. |
| Chromium desktop/mobile analysis flow | Passed with explicit test fixtures: independent options, frequency/gain requests, invalid-range handling, PNG loading/full-size/download, Routh display and parameter snapshots. |
| Chromium simulation/replay flow | Passed with explicit test fixtures: transport, returned plot, logged state/force replay, pause/speed/end/restart, drag and return to browser mode. |
| Browser JavaScript page errors | None in those checks. |
| Missing MATLAB | Actual packaged bridge reports the missing installation without fabricating results. |
| Locked temporary folder | Regression tests preserve successful toolbox results and real MATLAB/validation errors; the API remains available for subsequent requests. |
| Windows ZIP | Archive integrity and byte-for-byte packaged file contents verified. |

Browser and Node fixtures are only test data. They are not a fallback in the
production bridge and do not establish that MATLAB executed analysis scripts.

## Confirmed by the user on Windows

The user reports that Run Simulink completed and the returned response graph and
Replay MATLAB result in animation button appeared. This confirms a successful
application-to-MATLAB/Simulink run on that computer; it is not a report that the
MATLAB regression suite has been executed.

## Remaining acceptance checks

The user has not yet tested Bode, Nyquist, root locus and Routh–Hurwitz on the
licensed Windows installation. The cloud has no MATLAB installation. Consequently,
the project should be described as implemented with these final MATLAB checks
pending, rather than fully verified on every execution path.

1. Start the exported Windows launcher and open `http://127.0.0.1:8765/`.
2. Confirm MATLAB/toolbox availability. Plots require Control System Toolbox;
   the Routh table requires only MATLAB. Simulation requires Simulink.
3. Run each of the four analysis buttons with the default settings, inspect the
   labeled axes/table and download a plot. No preceding simulation is required.
4. From the source or exported bundle's `matlab-simulink` folder, run:

```matlab
results = runtests({'tests/test_lab_bridge.m', 'tests/test_lab_analysis.m'});
table(results)
```

The MATLAB tests cover regulation against the analytical solution, Routh boundary
cases, actual native PNG exports, proportional-only and zero controllers. Check
that required-toolbox tests passed rather than being skipped by an assumption.

## Model scope

This project models the linearized pendulum angle with ideal PD control. The cart
is visually fixed. It is not a nonlinear moving-cart simulation or a continuously
stepped live Simulink session. Each batch run holds the captured reference and
disturbance constant. Nyquist and root locus are finite sweeps with explicit axes
and ranges, not automatic proofs of stability from plot appearance alone.

The bonus project is a future, separate model and has not been implemented here.
