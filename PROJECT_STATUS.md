# Project implementation and verification status

Reviewed on 2026-11-18. MATLAB Online job/result file transfer is the default
workflow; see `matlab-online/README.md`. The user confirms successful Online
simulation and all four analysis operations. The migration is therefore
operational according to the user's execution report. The original desktop
bridge remains available as an optional mode.

All 30 automated tests and the Online ZIP integrity/source checks were rechecked
successfully on this review. The user's generated numerical results and MATLAB
regression-suite output have not been independently inspected. The shared browser
available to this coding environment still displays MathWorks sign-in.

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
- MATLAB Online job downloads for toolbox checks, simulation and each analysis;
  validated result import with request/snapshot matching and optional replay.
  No CMD, local server or Windows MATLAB is needed for this workflow. It is an
  explicit file transfer, not a direct REST connection to MATLAB Online.

## Verification completed in the cloud

| Check | Result |
| --- | --- |
| `pnpm test` | All 30 tests passed, including Online job/result validation. |
| `pnpm lint` | Passed. |
| `pnpm exec tsc --noEmit` | Passed. |
| `pnpm build` | Passed. Existing bundle-size and route-classification notices are informational. |
| `pnpm export:matlab` | Passed. |
| `pnpm export:online` | Passed. |
| Chromium desktop/mobile analysis flow | Passed with explicit test fixtures: independent options, frequency/gain requests, invalid-range handling, PNG loading/full-size/download, Routh display and parameter snapshots. |
| Chromium simulation/replay flow | Passed with explicit test fixtures: transport, returned plot, logged state/force replay, pause/speed/end/restart, drag and return to browser mode. |
| MATLAB Online browser flow | Passed with explicit fixtures: six job downloads, toolbox/simulation/all analysis imports, snapshot/range matching, malformed/wrong/oversized file rejection, replay, reload recovery, desktop/mobile layouts and zero backend API requests. |
| Browser JavaScript page errors | None in those checks. |
| Missing MATLAB | Actual packaged bridge reports the missing installation without fabricating results. |
| Locked temporary folder | Regression tests preserve successful toolbox results and real MATLAB/validation errors; the API remains available for subsequent requests. |
| MATLAB Online ZIP | Archive integrity and byte-for-byte packaged file contents verified; no Windows launcher or Node server is required. |

Browser and Node fixtures are only test data. They are not a fallback in the
production bridge and do not establish that MATLAB executed analysis scripts.

## Confirmed by the user on Windows

The user reports that Run Simulink completed and the returned response graph and
Replay MATLAB result in animation button appeared. This confirms a successful
application-to-MATLAB/Simulink run on that computer; it is not a report that the
MATLAB regression suite has been executed.

## Confirmed by the user in MATLAB Online

The user supplied the completed Online toolbox-check runner's output path. Its
job ID matches the starter job in the verified Online ZIP. This supports the
uploaded package and runner being used successfully; the result's product/license
fields themselves have not been inspected.

On 2026-11-18 the user explicitly confirmed that the Simulink simulation, Bode,
Nyquist, root locus and Routh-Hurwitz operations all completed successfully in
MATLAB Online. These are user-confirmed execution results, separate from the
cloud's fixture-based tests. No new runtime bug was reproduced in this review.

## Remaining independent numerical verification

Successful execution does not alone establish every numerical result or every
parameter combination. For independent verification, supply the generated
`.result.json` files and the native MATLAB test report. In MATLAB Online, from
the uploaded `matlab-simulink` folder, run:

```matlab
results = runtests({'tests/test_lab_bridge.m', 'tests/test_lab_analysis.m', 'tests/test_lab_online.m'});
table(results)
assert(~isempty(results) && all([results.Passed]), 'Some MATLAB tests failed or were skipped.')
```

The MATLAB tests cover regulation against the analytical solution, Routh boundary
cases, actual native PNG exports, proportional-only and zero controllers, and
the Online file round trip. Required-toolbox tests must pass rather than be
skipped by an assumption. The cloud has no installed MATLAB and cannot execute
these native regressions by itself.

## Model scope

This project models the linearized pendulum angle with ideal PD control. The cart
is visually fixed. It is not a nonlinear moving-cart simulation or a continuously
stepped live Simulink session. Each batch run holds the captured reference and
disturbance constant. Nyquist and root locus are finite sweeps with explicit axes
and ranges, not automatic proofs of stability from plot appearance alone.

The bonus project is a future, separate model and has not been implemented here.
