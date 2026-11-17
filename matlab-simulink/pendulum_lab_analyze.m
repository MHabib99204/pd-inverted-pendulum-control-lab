function pendulum_lab_analyze(requestPath, responsePath)
%PENDULUM_LAB_ANALYZE MATLAB analyses that do not run or require Simulink.
% Bode/Nyquist use L=Cpd*G. Root locus varies a positive multiplier alpha
% on the complete selected controller; alpha=1 is the current setting.
    request = jsondecode(fileread(requestPath));
    validateRequest(request);
    q = request.parameters;
    kind = request.analysis;
    a = q.m*q.L; b = -q.Kd; c = -(q.m*q.g + q.Kp);
    routh = pendulum_lab_routh([a b c]);
    poles = roots([a b c]);
    poleData = struct('real', num2cell(real(poles)), 'imag', num2cell(imag(poles)));
    transferFunctions = struct( ...
        'plant', sprintf('G(s) = -1 / [(%g)s^2 - (%g)]', a, q.m*q.g), ...
        'controller', sprintf('C(s) = (%g)s + (%g)', q.Kd, q.Kp), ...
        'loop', sprintf('L(s) = [(%g)s + (%g)] / [(%g)s^2 - (%g)]', -q.Kd, -q.Kp, a, q.m*q.g), ...
        'closedLoop', sprintf('T(s) = [(%g)s + (%g)] / [(%g)s^2 + (%g)s + (%g)]', -q.Kd, -q.Kp, a, b, c));
    result = struct('schemaVersion', 1, 'engine', 'MATLAB', 'release', version('-release'), ...
        'parameters', q, 'analysis', kind, 'frequency', request.frequency, 'gainMax', request.gainMax, ...
        'transferFunctions', transferFunctions, 'poles', poleData, 'routh', routh);

    if strcmp(kind, 'routh')
        result.title = 'Routh-Hurwitz stability table';
        result.axisDescription = 'Rows are descending powers of s. The first column and boundary cases determine closed-loop stability.';
    else
        if isempty(ver('control')) || ~license('test', 'Control_Toolbox')
            error('PendulumLab:ControlToolbox', 'Bode, Nyquist and root locus require an installed, licensed Control System Toolbox. The Routh table only requires MATLAB.');
        end
        G = tf(-1, [a 0 -q.m*q.g]);
        Cpd = tf([q.Kd q.Kp], 1);
        Loop = Cpd*G; % Do not minreal: keep the model's internal modes visible.
        w = logspace(log10(request.frequency.min), log10(request.frequency.max), 800);
        figureHandle = figure('Visible', 'off', 'Color', 'white', 'Position', [100 100 1100 780]);
        cleanup = onCleanup(@() close(figureHandle)); %#ok<NASGU>
        switch kind
            case 'bode'
                plotBode(Loop, w, q);
                result.title = 'Bode gain and phase of L(s) = C(s)G(s)';
                result.axisDescription = 'Horizontal: logarithmic angular frequency omega (rad/s), evaluated at s=j*omega. Vertical: magnitude (dB) above and phase (degrees) below.';
            case 'nyquist'
                plotNyquist(Loop, w);
                result.title = 'Nyquist plot of L(j*omega)';
                result.axisDescription = 'Horizontal: Re{L(j*omega)}. Vertical: Im{L(j*omega)}. Frequency is a parameter along the curve, not an axis. Both frequency branches and the critical point -1+j0 are shown. This is a finite frequency sweep.';
            case 'root-locus'
                if q.Kp == 0 && q.Kd == 0
                    error('PendulumLab:ZeroController', 'A zero controller has no nontrivial root locus. Set Kp or Kd to a nonzero value.');
                end
                plotLocus(Loop, G, poles, request.gainMax);
                result.title = 'Root locus in the s-plane';
                result.axisDescription = 'Horizontal: sigma=Re(s) (1/s). Vertical: omega=Im(s) (rad/s). Vary alpha>=0 in 1+alpha*L(s)=0, keeping the selected PD zero fixed. Red markers show alpha=1 (your selected gains).';
        end
        pngPath = fullfile(fileparts(responsePath), 'analysis.png');
        exportgraphics(figureHandle, pngPath, 'Resolution', 140);
        file = fopen(pngPath, 'rb');
        if file < 0, error('PendulumLab:Plot', 'Cannot read the exported plot.'); end
        fileCleanup = onCleanup(@() fclose(file));
        bytes = fread(file, Inf, '*uint8');
        clear fileCleanup;
        result.image = struct('mime', 'image/png', 'base64', matlab.net.base64encode(bytes));
    end
    file = fopen(responsePath, 'w', 'n', 'UTF-8');
    if file < 0, error('PendulumLab:Output', 'Cannot write the analysis response.'); end
    fileCleanup = onCleanup(@() fclose(file)); %#ok<NASGU>
    fprintf(file, '%s', jsonencode(result));
end

function plotBode(loop, w, q)
    tiledlayout(2, 1, 'TileSpacing', 'compact', 'Padding', 'compact');
    zeroController = q.Kp == 0 && q.Kd == 0;
    if ~zeroController
        [magnitude, phase] = bode(loop, w);
        magnitudeDb = 20*log10(reshape(magnitude, [], 1));
        phaseDeg = unwrap(reshape(phase, [], 1)*pi/180)*180/pi;
    end
    nexttile;
    if zeroController
        set(gca, 'XScale', 'log'); xlim([w(1) w(end)]); ylim([-100 0]);
        text(.5, .5, 'Zero controller: gain = 0 (-Inf dB)', 'Units', 'normalized', 'HorizontalAlignment', 'center');
    else
        semilogx(w, magnitudeDb, 'b-', 'LineWidth', 1.8);
    end
    hold on; yline(0, 'k--', '0 dB'); grid on;
    xlabel('Angular frequency \omega (rad/s)'); ylabel('Gain magnitude (dB)');
    title('Bode plot of the open-loop L(s) = C_{PD}(s)G(s)');
    nexttile;
    if zeroController
        set(gca, 'XScale', 'log'); xlim([w(1) w(end)]); ylim([-180 180]);
        text(.5, .5, 'Phase is undefined for a zero controller', 'Units', 'normalized', 'HorizontalAlignment', 'center');
    else
        semilogx(w, phaseDeg, 'r-', 'LineWidth', 1.8);
    end
    hold on; yline(-180, 'k--', '-180 deg'); grid on;
    xlabel('Angular frequency \omega (rad/s)'); ylabel('Phase (deg)');
end

function plotNyquist(loop, w)
    [re, im] = nyquist(loop, w);
    re = reshape(re, [], 1); im = reshape(im, [], 1);
    plot(re, im, 'b-', 'LineWidth', 1.8); hold on;
    plot(flipud(re), flipud(-im), 'r--', 'LineWidth', 1.5);
    plot(-1, 0, 'kx', 'MarkerSize', 13, 'LineWidth', 2.3);
    plot(re(1), im(1), 'bo', 'MarkerFaceColor', 'b', 'MarkerSize', 6);
    direction(re, im, 'b'); direction(flipud(re), flipud(-im), 'r');
    grid on; axis equal;
    xlabel('Real part Re[L(j\omega)]'); ylabel('Imaginary part Im[L(j\omega)]');
    title(sprintf('Nyquist: \\omega from %.3g to %.3g rad/s', w(1), w(end)));
    legend('+\omega branch', '-\omega branch', 'Critical point -1+j0', 'Start at \omega_{min}', 'Location', 'best');
end

function direction(x, y, color)
    index = round(numel(x)*.5); following = min(numel(x), index+25);
    dx = x(following)-x(index); dy = y(following)-y(index);
    if hypot(dx, dy) > 0
        quiver(x(index), y(index), dx, dy, 0, 'Color', color, 'LineWidth', 1.5, 'MaxHeadSize', 1, 'HandleVisibility', 'off');
    end
end

function plotLocus(loop, plant, selectedPoles, gainMax)
    gain = unique([0, 1, logspace(-4, log10(gainMax), 800)]);
    locus = rlocus(loop, gain);
    handles = []; labels = {};
    for branch = 1:size(locus, 1)
        h = plot(real(locus(branch, :)), imag(locus(branch, :)), 'b-', 'LineWidth', 1.5); hold on;
        if branch == 1, handles = h; labels = {'Root locus'}; end
    end
    p = pole(plant); z = zero(loop);
    handles(end+1) = plot(real(p), imag(p), 'kx', 'MarkerSize', 11, 'LineWidth', 2); labels{end+1} = 'Open-loop plant poles';
    if ~isempty(z)
        handles(end+1) = plot(real(z), imag(z), 'bo', 'MarkerSize', 9, 'LineWidth', 1.5); labels{end+1} = 'Controller zero';
    end
    handles(end+1) = plot(real(selectedPoles), imag(selectedPoles), 'rx', 'MarkerSize', 13, 'LineWidth', 2.5); labels{end+1} = 'Selected poles (alpha=1)';
    xline(0, 'k:'); yline(0, 'k:'); grid on; axis equal;
    xlabel('Real part \sigma = Re(s) (s^{-1})'); ylabel('Imaginary part \omega = Im(s) (rad/s)');
    title(sprintf('Root locus: 1+\\alpha L(s)=0, 0 \\leq \\alpha \\leq %.3g', gainMax));
    legend(handles, labels, 'Location', 'best');
end

function validateRequest(r)
    assert(isstruct(r) && r.schemaVersion == 1, 'PendulumLab:Request', 'Unsupported analysis request.');
    assert(any(strcmp(r.analysis, {'bode', 'nyquist', 'root-locus', 'routh'})), 'PendulumLab:Analysis', 'Unknown analysis option.');
    fields = {'g', 1, 20; 'L', .25, 2.5; 'm', .2, 5; 'Kp', -60, 20; 'Kd', -15, 8; 'reference', -.3, .3; 'disturbance', -8, 8};
    for index = 1:size(fields, 1)
        validateattributes(r.parameters.(fields{index, 1}), {'numeric'}, {'scalar', 'real', 'finite', '>=', fields{index, 2}, '<=', fields{index, 3}});
    end
    validateattributes(r.frequency.min, {'numeric'}, {'scalar', 'real', 'finite', '>=', 1e-6, '<=', 1e6});
    validateattributes(r.frequency.max, {'numeric'}, {'scalar', 'real', 'finite', '>', r.frequency.min, '<=', 1e6});
    validateattributes(r.gainMax, {'numeric'}, {'scalar', 'real', 'finite', '>=', 1, '<=', 10000});
end
