# MATLAB Online result inspection — 2026-11-18

Conclusion: the uploaded evidence supports successful migration and passing native
MATLAB regression tests for the covered cases. The original CSV reports all seven
tests passing. A later loaded-model precondition error was followed by a successful
targeted Simulink rerun, documented below.

## Uploaded evidence

- `online-results-review.zip`: valid archive, SHA-256 `a5d1681ab0622016b188450ec5d8f85463340c4fe8569fb23cf5b89459ae3b76`.
- One actual `.result.json`: toolbox check. It passes the production Online importer contract.
- `matlab-online-verification.csv`: seven native MATLAB test results. Their names exactly match all seven tests shipped in the project.
- `verified-default-simulation.mat`: MATLAB v5 file containing `labSimOutput`, an MCOS `Simulink.SimulationOutput` object.

## MATLAB products

- MATLAB 26.2.0.3468271, R2026b Update 2.
- Simulink 26.2: installed and licensed.
- Control System Toolbox 26.2: installed and licensed.

## Native test report

| Test | Passed | Failed | Incomplete | Duration (s) |
| --- | --- | --- | --- | --- |
| test_lab_analysis/testRouthStabilityAndBoundaryCases | 1 | 0 | 0 | 0.251088 |
| test_lab_analysis/testRouthRequestNeedsNoControlToolboxOrSimulink | 1 | 0 | 0 | 0.117239 |
| test_lab_analysis/testNativePlotExports | 1 | 0 | 0 | 78.852640 |
| test_lab_analysis/testProportionalOnlyAndZeroControllers | 1 | 0 | 0 | 32.929189 |
| test_lab_bridge/testActualSimulinkRegulation | 1 | 0 | 0 | 12.999424 |
| test_lab_online/testOnlineRouthRoundTrip | 1 | 0 | 0 | 0.240217 |
| test_lab_online/testUnknownOperationsCannotExecute | 1 | 0 | 0 | 0.019148 |

Total: **7 passed, 0 failed, 0 incomplete**, 125.409 seconds.

The simulation test compares actual logged theta/omega with the analytical regulation solution over 2 seconds, from theta=0.1 rad and omega=0, at m=L=1, g=9.81, Kp=-19.62 and Kd=-4. Passing implies the source assertions theta error < 0.002 rad and omega error < 0.005 rad/s were satisfied. The CSV does not contain the measured maximum errors.

The analysis tests cover stable/unstable/boundary Routh cases, native Bode/Nyquist/root-locus PNG signatures, proportional-only and zero controllers. The Online tests cover a Routh file round trip and rejection of unknown operations.

## Subsequent targeted Simulink rerun

The user later supplied command output in which the four analysis tests and two
Online tests passed, but `test_lab_bridge/testActualSimulinkRegulation` stopped
with `PendulumLab:ModelLoaded`. The adapter refuses to rebuild a model of the same
name while it is loaded; that guard protects the user's existing model session.
The run did not reach its numerical comparison, so it was not a failed numerical
assertion.

The final MATLAB Online screenshot supplied by the user shows:

| Test | Passed | Failed | Incomplete | Duration (s) |
| --- | --- | --- | --- | --- |
| test_lab_bridge/testActualSimulinkRegulation | 1 | 0 | 0 | 3.7100 |

This confirms that the previously blocked test subsequently completed and passed.
It is separate from the original seven-test CSV; that file is retained unchanged.
The screenshot shows the final test result, not a log of every recovery action or
the measured maximum numerical errors. No runtime code was changed for this rerun.

For a repeatable check that stops when the model has unsaved changes, see the
[Online test instructions](../matlab-online/README.md#repeat-the-native-tests-safely).

## Independent mathematical check

The default characteristic polynomial is s² + 4s + 9.81. Its poles are approximately **−2 ± j2.410394**, both in the left half-plane. This is a calculation from the source model/default parameters, not a measurement extracted from the saved MAT object.

## Limits of this inspection

The archive contains no per-analysis `.result.json` files or PNG plots, and no simulation `.result.json` with plain logged samples. Those files cannot be visually or numerically inspected directly from this archive. The native test report does provide passing execution evidence for those MATLAB entry points.

The installed SciPy reader recognizes the saved MAT variable as a `Simulink.SimulationOutput` MCOS object but does not expose its logged numeric arrays. Therefore no independent sample-by-sample comparison of this particular saved run was performed. To enable that, export its theta log as CSV in MATLAB, or provide a simulation `.result.json` produced by the Online runner.

No runtime code change was needed based on this evidence. Passing these tests validates their covered cases; it is not a guarantee for every parameter combination or the future bonus model.

## Optional export for sample-by-sample inspection

In MATLAB Online, from the uploaded `matlab-simulink` folder, run:

```matlab
savedRun = load('online-results/verified-default-simulation.mat');
thetaLog = savedRun.labSimOutput.get('theta_ts');
writetable(table(thetaLog.Time(:), thetaLog.Data(:), ...
    'VariableNames', {'Time_s', 'Theta_rad'}), ...
    'online-results/theta-review.csv');
```

Download `online-results/theta-review.csv` and share it for a direct trace comparison.
A simulation `.result.json` from the app's Online job workflow is preferable when
available because it also records parameters, initial state, angular velocity and
force. Per-analysis `.result.json` files include the plots and full captured settings.
