function results = analyze_and_simulate_pd(makePlots)
%ANALYZE_AND_SIMULATE_PD Derive matrices, test stability, and simulate.
%
% results = analyze_and_simulate_pd(true) also saves a response plot and a
% text verification report next to this file.

    if nargin < 1
        makePlots = true;
    end

    scriptDir = fileparts(mfilename('fullpath'));
    modelName = 'pd_inverted_pendulum_closed_loop';
    modelPath = fullfile(scriptDir, [modelName '.slx']);

    if ~isfile(modelPath)
        build_pd_closed_loop();
    end

    load_system(modelPath);
    modelWorkspace = get_param(modelName, 'ModelWorkspace');

    m  = modelWorkspace.getVariable('m');
    L  = modelWorkspace.getVariable('L');
    g  = modelWorkspace.getVariable('g');
    Kp = modelWorkspace.getVariable('Kp');
    Kd = modelWorkspace.getVariable('Kd');

    % Open-loop plant matrices for x = [theta; theta_dot], y = theta.
    A = [0, 1; g/L, 0];
    B = [0; -1/(m*L)];
    C = [1, 0];
    D = 0;

    % Closed-loop matrices for e = r-theta, u = Kp*e+Kd*e_dot,
    % with external input w = [r; r_dot].
    Acl = [0, 1; g/L + Kp/(m*L), Kd/(m*L)];
    Bcl = [0, 0; -Kp/(m*L), -Kd/(m*L)];
    Ccl = [1, 0];
    Dcl = [0, 0];

    poles = eig(Acl);
    asymptoticallyStable = all(real(poles) < 0);
    theoreticalConditionsMet = (Kp < -m*g) && (Kd < 0);

    results = struct( ...
        'A', A, 'B', B, 'C', C, 'D', D, ...
        'Acl', Acl, 'Bcl', Bcl, 'Ccl', Ccl, 'Dcl', Dcl, ...
        'poles', poles, ...
        'asymptoticallyStable', asymptoticallyStable, ...
        'theoreticalConditionsMet', theoreticalConditionsMet);

    % Classical feedback analysis. Nyquist, Bode, and root locus use the
    % loop transfer L(s) = C_PD(s)G(s), not the already closed-loop T(s).
    controlAnalysis = generate_control_analysis_plots( ...
        m, L, g, Kp, Kd, scriptDir, makePlots);
    results.G = controlAnalysis.G;
    results.Cpd = controlAnalysis.Cpd;
    results.Loop = controlAnalysis.Loop;
    results.T = controlAnalysis.T;
    results.rootLocusBase = controlAnalysis.rootLocusBase;
    results.rootLocusGain = controlAnalysis.rootLocusGain;
    results.pdZero = controlAnalysis.pdZero;

    fprintf('\nPlant matrices\n');
    fprintf('A =\n'); disp(A);
    fprintf('B =\n'); disp(B);
    fprintf('C =\n'); disp(C);
    fprintf('D =\n'); disp(D);
    fprintf('\nClosed-loop matrices, w = [r; r_dot]\n');
    fprintf('Acl =\n'); disp(Acl);
    fprintf('Bcl =\n'); disp(Bcl);
    fprintf('Ccl =\n'); disp(Ccl);
    fprintf('Dcl =\n'); disp(Dcl);
    fprintf('Closed-loop poles =\n'); disp(poles);
    fprintf('Asymptotically stable: %d\n', asymptoticallyStable);

    simOut = sim(modelName);
    theta = simOut.get('theta_ts');
    control = simOut.get('u_ts');
    reference = simOut.get('r_ts');
    errorSignal = simOut.get('e_ts');

    results.theta = theta;
    results.control = control;
    results.reference = reference;
    results.error = errorSignal;

    reportPath = fullfile(scriptDir, 'verification_results.txt');
    reportFile = fopen(reportPath, 'w');
    cleanup = onCleanup(@() fclose(reportFile));
    fprintf(reportFile, 'General PD closed-loop inverted-pendulum verification\n');
    fprintf(reportFile, 'Convention: e = r - theta; u = Kp*e + Kd*de/dt\n\n');
    fprintf(reportFile, 'm = %.12g kg\nL = %.12g m\ng = %.12g m/s^2\n', m, L, g);
    fprintf(reportFile, 'Kp = %.12g\nKd = %.12g\n\n', Kp, Kd);
    writeMatrix(reportFile, 'A', A);
    writeMatrix(reportFile, 'B', B);
    writeMatrix(reportFile, 'C', C);
    writeMatrix(reportFile, 'D', D);
    writeMatrix(reportFile, 'Acl', Acl);
    writeMatrix(reportFile, 'Bcl', Bcl);
    writeMatrix(reportFile, 'Ccl', Ccl);
    writeMatrix(reportFile, 'Dcl', Dcl);
    fprintf(reportFile, 'Closed-loop poles:\n');
    for index = 1:numel(poles)
        fprintf(reportFile, '  %.12g %+.12gi\n', real(poles(index)), imag(poles(index)));
    end
    fprintf(reportFile, '\nTheoretical stability conditions Kp < -m*g and Kd < 0: %s\n', ...
        logicalText(theoreticalConditionsMet));
    fprintf(reportFile, 'Eigenvalue stability check Re(lambda) < 0: %s\n', ...
        logicalText(asymptoticallyStable));
    fprintf(reportFile, 'Simulation completed with %d logged theta samples.\n', numel(theta.Time));
    fprintf(reportFile, '\nControl-analysis artifacts:\n');
    fprintf(reportFile, '  nyquist_open_loop.png\n');
    fprintf(reportFile, '  bode_open_loop.png\n');
    fprintf(reportFile, '  root_locus_pd.png\n');
    fprintf(reportFile, 'Root-locus parameterization: C(s) = -K*(s+z)\n');
    fprintf(reportFile, '  K = -Kd = %.12g\n', controlAnalysis.rootLocusGain);
    fprintf(reportFile, '  z = Kp/Kd = %.12g rad/s\n', controlAnalysis.pdZero);
    clear cleanup;

    if makePlots
        figureHandle = figure('Visible', 'off', 'Color', 'white', ...
            'Position', [100 100 1050 700]);
        tiledlayout(2, 1, 'TileSpacing', 'compact', 'Padding', 'compact');

        nexttile;
        plot(reference.Time, reference.Data, '--', 'LineWidth', 1.4);
        hold on;
        plot(theta.Time, theta.Data, 'LineWidth', 1.6);
        grid on;
        ylabel('Angle (rad)');
        title('PD closed-loop angular response');
        legend('r', '\theta', 'Location', 'best');

        nexttile;
        plot(control.Time, control.Data, 'LineWidth', 1.4);
        grid on;
        xlabel('Time (s)');
        ylabel('u (N)');
        title('Cart control force');

        exportgraphics(figureHandle, fullfile(scriptDir, 'pd_closed_loop_response.png'), ...
            'Resolution', 160);
        close(figureHandle);
    end

    close_system(modelName, 0);
end

function writeMatrix(fileId, name, value)
    fprintf(fileId, '%s =\n', name);
    for row = 1:size(value, 1)
        fprintf(fileId, '  ');
        fprintf(fileId, '% .12g ', value(row, :));
        fprintf(fileId, '\n');
    end
    fprintf(fileId, '\n');
end

function value = logicalText(flag)
    if flag
        value = 'PASS';
    else
        value = 'FAIL';
    end
end
