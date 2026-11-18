# Project implementation and verification status

Reviewed on 2026-11-18. MATLAB Online job/result file transfer is the default
workflow; see `matlab-online/README.md`. Uploaded native evidence has now been
inspected: MATLAB Online R2026b Update 2 reports installed/licensed Simulink and
Control System Toolbox, and all seven shipped MATLAB tests pass with zero failures
or incomplete/skipped results. The actual toolbox JSON also passes the production
Online importer contract. See [the inspection report](verification/matlab-online-2026-11-18.md)
and [native test CSV](verification/matlab-online-2026-11-18.csv).

The migration and covered regression cases are verified by this supplied evidence.
The current pendulum lab is complete within the model scope below. A later
user-supplied MATLAB Online screenshot confirms the targeted Simulink test rerun:
1 passed, 0 failed, 0 incomplete, in 3.7100 seconds. The preceding loaded-model
precondition error did not recur in that successful run.
The cloud's 30 automated tests and Online ZIP checks also pass. The original desktop
bridge remains available as an optional mode. Detailed saved-run samples and
per-analysis plots were not directly inspected; see the scope limits below.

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
| Graph axis labels (2026-11-18) | Verified actual live-canvas horizontal/vertical label placement, units and tick scales; returned response and Bode/Nyquist/root-locus axis guides checked with explicit imports on desktop/tablet/mobile. Labels remain present after reset with empty history; graph clicks preserve the simulation state. No page errors. |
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

## Native MATLAB Online evidence inspected

The user supplied `online-results-review.zip`. Its toolbox job ID matches the
starter job in the verified Online package. The JSON passes the real browser/server
contract validator and reports MATLAB R2026b Update 2, Simulink 26.2 and Control
System Toolbox 26.2, with both add-on products installed and licensed.

The uploaded native MATLAB CSV contains all seven test names from the shipped
suite: 7 passed, 0 failed and 0 incomplete, in 125.409 seconds. It covers numerical
Simulink regulation against the analytical solution, Routh boundary cases, native
PNG exports, proportional-only/zero controllers, the Online round trip and unknown
operation rejection. See `verification/` for the report and original CSV.

The user also reports successful simulation and all four analysis operations in
their Online workflow. Verification recorded here is based on uploaded files and
the user's supplied MATLAB output/screenshots, rather than a MATLAB execution
performed inside the cloud coding environment.

### Subsequent Simulink rerun

After the passing CSV was supplied, a repeat run reported
`PendulumLab:ModelLoaded` in `testActualSimulinkRegulation`. The adapter deliberately
refuses to replace a model that is already loaded, protecting its unsaved changes.
The final user-supplied screenshot of `bridgeResult` reports
`test_lab_bridge/testActualSimulinkRegulation`: **1 passed, 0 failed,
0 incomplete**, duration **3.7100 seconds**. This is a separate targeted rerun;
the original seven-test CSV and its timings remain unchanged. No runtime code
change was required. See the [Online guide](matlab-online/README.md#repeat-the-native-tests-safely)
for safe test preparation.

## Inspection limits and optional deeper verification

The ZIP has no per-analysis JSON/PNG outputs or simulation JSON with plain samples.
Its saved `labSimOutput` variable is an MCOS `Simulink.SimulationOutput` object;
the installed SciPy reader cannot decode its logged numeric arrays. The native
regression report is passing, but the specific saved MAT trace was not independently
compared sample by sample. Supplying plain CSV logs or the Online runner's simulation
`.result.json` would enable that additional comparison. No code defect was found
from the supplied evidence, and no runtime change was needed.

The native suite can be repeated from the `matlab-simulink` folder using the
[Online guide's guarded preparation and test commands](matlab-online/README.md#repeat-the-native-tests-safely).
That preparation stops if the loaded pendulum model has unsaved changes.

Passing the suite verifies its covered cases; it does not certify every possible
parameter combination, browser or future bonus model.

## Model scope

This project models the linearized pendulum angle with ideal PD control. The cart
is visually fixed. It is not a nonlinear moving-cart simulation or a continuously
stepped live Simulink session. Each batch run holds the captured reference and
disturbance constant. Nyquist and root locus are finite sweeps with explicit axes
and ranges, not automatic proofs of stability from plot appearance alone.

The bonus project is a future, separate model and has not been implemented here.
