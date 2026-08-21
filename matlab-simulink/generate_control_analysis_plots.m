function analysis = generate_control_analysis_plots(m, L, g, Kp, Kd, outputDir, makePlots)
%GENERATE_CONTROL_ANALYSIS_PLOTS Create Nyquist, Bode, and root-locus plots.
%
% The feedback convention is e = r-theta and feedback(Loop,1), so
%
%   G(s)    = -1/(m*L*s^2 - m*g)
%   Cpd(s)  = Kd*s + Kp
%   Loop(s) = Cpd(s)*G(s)
%   T(s)    = Loop(s)/(1 + Loop(s)).
%
% A conventional root locus varies one positive scalar K. For the stable
% sign choice Kp<0 and Kd<0, the controller is parameterized as
%
%   Cpd(s) = -K*(s+z),  K=-Kd>0,  z=Kp/Kd>0.

    if nargin < 7
        makePlots = true;
    end

    s = tf('s');
    G = -1/(m*L*s^2 - m*g);
    Cpd = Kd*s + Kp;
    Loop = minreal(Cpd*G);
    T = minreal(feedback(Loop, 1));

    if Kd == 0
        error('The fixed-zero PD root locus requires Kd to be nonzero.');
    end

    rootLocusGain = -Kd;
    pdZero = Kp/Kd;
    rootLocusBase = (s + pdZero)/(m*L*s^2 - m*g);

    analysis = struct( ...
        'G', G, ...
        'Cpd', Cpd, ...
        'Loop', Loop, ...
        'T', T, ...
        'rootLocusBase', rootLocusBase, ...
        'rootLocusGain', rootLocusGain, ...
        'pdZero', pdZero);

    if ~makePlots
        return;
    end

    characteristicFrequency = sqrt(g/L);
    frequency = logspace( ...
        log10(characteristicFrequency)-2.5, ...
        log10(characteristicFrequency)+2.5, 2500);

    %% Nyquist plot of the open-loop loop transfer L(s)
    [realPart, imaginaryPart] = nyquist(Loop, frequency);
    realPart = squeeze(realPart);
    imaginaryPart = squeeze(imaginaryPart);

    nyquistFigure = figure('Visible', 'off', 'Color', 'white', ...
        'Position', [100 100 1000 760]);
    plot(realPart, imaginaryPart, 'b-', 'LineWidth', 1.8);
    hold on;
    plot(realPart, -imaginaryPart, 'r--', 'LineWidth', 1.5);
    plot(-1, 0, 'kx', 'MarkerSize', 13, 'LineWidth', 2.4);
    plot(realPart(1), imaginaryPart(1), 'bo', ...
        'MarkerFaceColor', 'b', 'MarkerSize', 6);
    grid on;
    axis equal;
    xlabel('Real\{L(j\omega)\}');
    ylabel('Imaginary\{L(j\omega)\}');
    title('Nyquist plot of the open-loop L(s) = C_{PD}(s)G(s)');
    legend('+\omega branch', '-\omega branch', 'Critical point -1+j0', ...
        'Low-frequency start', 'Location', 'best');
    exportgraphics(nyquistFigure, fullfile(outputDir, 'nyquist_open_loop.png'), ...
        'Resolution', 170);
    close(nyquistFigure);

    %% Bode magnitude and phase of the open-loop loop transfer L(s)
    [magnitude, phase, bodeFrequency] = bode(Loop, frequency);
    magnitudeDb = 20*log10(squeeze(magnitude));
    phaseDeg = squeeze(phase);
    % Display the equivalent phase on the conventional [-180, 180) branch.
    phaseDeg = mod(phaseDeg + 180, 360) - 180;

    bodeFigure = figure('Visible', 'off', 'Color', 'white', ...
        'Position', [100 100 1050 780]);
    tiledlayout(2, 1, 'TileSpacing', 'compact', 'Padding', 'compact');

    nexttile;
    semilogx(bodeFrequency, magnitudeDb, 'b-', 'LineWidth', 1.8);
    hold on;
    yline(0, 'k--', '0 dB', 'LineWidth', 1.0);
    grid on;
    ylabel('Magnitude (dB)');
    title('Bode plot of the open-loop L(s) = C_{PD}(s)G(s)');

    nexttile;
    semilogx(bodeFrequency, phaseDeg, 'r-', 'LineWidth', 1.8);
    hold on;
    yline(-180, 'k--', '-180 deg', 'LineWidth', 1.0);
    grid on;
    xlabel('Angular frequency \omega (rad/s)');
    ylabel('Phase (deg)');

    exportgraphics(bodeFigure, fullfile(outputDir, 'bode_open_loop.png'), ...
        'Resolution', 170);
    close(bodeFigure);

    %% Root locus with fixed PD zero and variable positive gain K=-Kd
    rootLocusFigure = figure('Visible', 'off', 'Color', 'white', ...
        'Position', [100 100 1000 760]);
    rlocus(rootLocusBase);
    hold on;
    grid on;
    sgrid;

    selectedClosedLoop = feedback(rootLocusGain*rootLocusBase, 1);
    selectedPoles = pole(selectedClosedLoop);
    plot(real(selectedPoles), imag(selectedPoles), 'rx', ...
        'MarkerSize', 14, 'LineWidth', 2.5);

    title(sprintf(['Root locus: C_{PD}(s)=-K(s+z), z=%.4g rad/s; ' ...
        'selected K=%.4g'], pdZero, rootLocusGain));
    exportgraphics(rootLocusFigure, fullfile(outputDir, 'root_locus_pd.png'), ...
        'Resolution', 170);
    close(rootLocusFigure);

    fprintf('\nControl System Toolbox analysis\n');
    fprintf('G(s) =\n'); disp(G);
    fprintf('Cpd(s) =\n'); disp(Cpd);
    fprintf('Loop L(s) =\n'); disp(Loop);
    fprintf('Closed loop T(s) =\n'); disp(T);
    fprintf('Root locus uses z = %.12g and selected K = %.12g.\n', ...
        pdZero, rootLocusGain);
end
