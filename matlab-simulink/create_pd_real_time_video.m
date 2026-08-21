function videoPath = create_pd_real_time_video()
%CREATE_PD_REAL_TIME_VIDEO Animate the verified Simulink response in real time.
%
% The supplied plant model contains only theta and theta_dot. It does not
% contain cart position or velocity states, so the cart is intentionally
% drawn at a fixed location. The force arrow shows the signed control input.

    scriptDir = fileparts(mfilename('fullpath'));
    modelName = 'pd_inverted_pendulum_closed_loop';
    modelPath = fullfile(scriptDir, [modelName '.slx']);
    videoPath = fullfile(scriptDir, 'pd_closed_loop_real_time.mp4');

    if ~isfile(modelPath)
        build_pd_closed_loop();
    end

    load_system(modelPath);
    modelWorkspace = get_param(modelName, 'ModelWorkspace');

    m = modelWorkspace.getVariable('m');
    L = modelWorkspace.getVariable('L');
    g = modelWorkspace.getVariable('g');
    Kp = modelWorkspace.getVariable('Kp');
    Kd = modelWorkspace.getVariable('Kd');
    Tstop = modelWorkspace.getVariable('Tstop');

    simOut = sim(modelName);
    thetaLog = simOut.get('theta_ts');
    forceLog = simOut.get('u_ts');
    referenceLog = simOut.get('r_ts');
    errorLog = simOut.get('e_ts');

    frameRate = 30;
    frameTime = (0:1/frameRate:Tstop).';
    theta = interp1(thetaLog.Time, thetaLog.Data, frameTime, 'pchip');
    force = interp1(forceLog.Time, forceLog.Data, frameTime, 'linear');
    reference = interp1(referenceLog.Time, referenceLog.Data, frameTime, 'previous');
    errorSignal = interp1(errorLog.Time, errorLog.Data, frameTime, 'linear');
    omega = gradient(theta, 1/frameRate);

    proportionalForce = Kp*errorSignal;
    derivativeForce = force-proportionalForce;

    maxForce = max(abs(force));
    if maxForce < eps
        maxForce = 1;
    end

    videoWriter = VideoWriter(videoPath, 'MPEG-4');
    videoWriter.FrameRate = frameRate;
    videoWriter.Quality = 95;
    open(videoWriter);
    writerCleanup = onCleanup(@() close(videoWriter));

    figureHandle = figure('Visible', 'off', 'Color', 'white', ...
        'Position', [100 100 1280 720], 'Renderer', 'opengl');
    figureCleanup = onCleanup(@() close(figureHandle));

    sceneAxes = axes(figureHandle, 'Position', [0.035 0.08 0.57 0.86]);
    angleAxes = axes(figureHandle, 'Position', [0.67 0.58 0.30 0.32]);
    forceAxes = axes(figureHandle, 'Position', [0.67 0.12 0.30 0.32]);

    %% Physical-system scene
    axes(sceneAxes); %#ok<LAXES>
    hold(sceneAxes, 'on');
    axis(sceneAxes, 'equal');
    axis(sceneAxes, [-3.4 3.4 -0.15 4.0]);
    sceneAxes.XTick = [];
    sceneAxes.YTick = [];
    box(sceneAxes, 'on');
    title(sceneAxes, 'Real-time PD stabilization of the upright pendulum', ...
        'FontSize', 16, 'FontWeight', 'bold');

    groundY = 0.20;
    cartWidth = 1.70;
    cartHeight = 0.58;
    pivot = [0, groundY+cartHeight];
    visualRodLength = 2.35;

    plot(sceneAxes, [-3.2 3.2], [groundY groundY], 'k-', 'LineWidth', 2);
    rectangle(sceneAxes, 'Position', [-cartWidth/2 groundY cartWidth cartHeight], ...
        'FaceColor', [0.72 0.82 0.92], 'EdgeColor', [0.1 0.25 0.4], ...
        'LineWidth', 2);
    rectangle(sceneAxes, 'Position', [-0.62 groundY-0.16 0.30 0.30], ...
        'Curvature', [1 1], 'FaceColor', [0.18 0.18 0.20]);
    rectangle(sceneAxes, 'Position', [0.32 groundY-0.16 0.30 0.30], ...
        'Curvature', [1 1], 'FaceColor', [0.18 0.18 0.20]);

    rodLine = plot(sceneAxes, [pivot(1) pivot(1)], ...
        [pivot(2) pivot(2)+visualRodLength], '-', ...
        'Color', [0.15 0.15 0.18], 'LineWidth', 5);
    pivotMarker = plot(sceneAxes, pivot(1), pivot(2), 'ko', ...
        'MarkerFaceColor', 'white', 'MarkerSize', 8, 'LineWidth', 2);
    bobMarker = plot(sceneAxes, pivot(1), pivot(2)+visualRodLength, 'o', ...
        'Color', [0.55 0.05 0.05], 'MarkerFaceColor', [0.9 0.2 0.12], ...
        'MarkerSize', 18, 'LineWidth', 2);

    verticalReference = plot(sceneAxes, [pivot(1) pivot(1)], ...
        [pivot(2) pivot(2)+0.85], 'k--', 'LineWidth', 1.2);
    angleArc = plot(sceneAxes, nan, nan, '-', ...
        'Color', [0.2 0.45 0.9], 'LineWidth', 2);
    angleLabel = text(sceneAxes, pivot(1)+0.18, pivot(2)+0.75, '\theta', ...
        'Color', [0.1 0.3 0.8], 'FontSize', 15, 'FontWeight', 'bold');

    forceArrow = quiver(sceneAxes, 0, groundY+cartHeight/2, 0, 0, 0, ...
        'Color', [0.85 0.12 0.08], 'LineWidth', 3, 'MaxHeadSize', 0.55);
    forceLabel = text(sceneAxes, 0, groundY+cartHeight/2+0.25, 'u = 0 N', ...
        'HorizontalAlignment', 'center', 'Color', [0.75 0.05 0.05], ...
        'FontSize', 13, 'FontWeight', 'bold');

    stateText = text(sceneAxes, -3.15, 3.78, '', ...
        'VerticalAlignment', 'top', 'FontName', 'Consolas', 'FontSize', 12, ...
        'BackgroundColor', [0.96 0.98 1.0], 'EdgeColor', [0.55 0.65 0.8], ...
        'Margin', 7);
    controlText = text(sceneAxes, 0.82, 3.78, '', ...
        'VerticalAlignment', 'top', 'FontName', 'Consolas', 'FontSize', 10.5, ...
        'BackgroundColor', [1.0 0.98 0.94], 'EdgeColor', [0.8 0.6 0.4], ...
        'Margin', 6);
    text(sceneAxes, 0, -0.02, ...
        'Cart position is fixed visually: its translational state is not present in the supplied model.', ...
        'HorizontalAlignment', 'center', 'FontSize', 10, ...
        'Color', [0.35 0.35 0.35]);

    %% Live plots
    plot(angleAxes, frameTime, reference, '--', 'Color', [0.25 0.55 0.9], ...
        'LineWidth', 1.2);
    hold(angleAxes, 'on');
    plot(angleAxes, frameTime, theta, '-', 'Color', [0.82 0.82 0.82], ...
        'LineWidth', 1.1);
    liveAngle = plot(angleAxes, nan, nan, 'b-', 'LineWidth', 2.2);
    anglePoint = plot(angleAxes, nan, nan, 'bo', 'MarkerFaceColor', 'b');
    grid(angleAxes, 'on');
    xlim(angleAxes, [0 Tstop]);
    angleRange = max([0.12; abs(theta(:)); abs(reference(:))]);
    ylim(angleAxes, 1.15*[-angleRange angleRange]);
    ylabel(angleAxes, 'Angle (rad)');
    title(angleAxes, 'Output y=\theta and reference r');
    legend(angleAxes, 'r(t)', 'full \theta(t)', 'elapsed \theta(t)', ...
        'Location', 'northeast');

    plot(forceAxes, frameTime, force, '-', 'Color', [0.82 0.82 0.82], ...
        'LineWidth', 1.1);
    hold(forceAxes, 'on');
    liveForce = plot(forceAxes, nan, nan, 'r-', 'LineWidth', 2.2);
    forcePoint = plot(forceAxes, nan, nan, 'ro', 'MarkerFaceColor', 'r');
    yline(forceAxes, 0, 'k:');
    grid(forceAxes, 'on');
    xlim(forceAxes, [0 Tstop]);
    ylim(forceAxes, 1.15*[-maxForce maxForce]);
    xlabel(forceAxes, 'Time (s)');
    ylabel(forceAxes, 'Force (N)');
    title(forceAxes, 'Controller output u(t)');

    %% Render one frame per 1/frameRate seconds of simulation time.
    for frameIndex = 1:numel(frameTime)
        currentTheta = theta(frameIndex);
        bobX = pivot(1)+visualRodLength*sin(currentTheta);
        bobY = pivot(2)+visualRodLength*cos(currentTheta);
        set(rodLine, 'XData', [pivot(1) bobX], 'YData', [pivot(2) bobY]);
        set(bobMarker, 'XData', bobX, 'YData', bobY);

        arcAngles = linspace(0, currentTheta, 40);
        arcRadius = 0.62;
        set(angleArc, 'XData', pivot(1)+arcRadius*sin(arcAngles), ...
            'YData', pivot(2)+arcRadius*cos(arcAngles));
        labelAngle = currentTheta/2;
        set(angleLabel, ...
            'Position', [pivot(1)+(arcRadius+0.18)*sin(labelAngle), ...
                         pivot(2)+(arcRadius+0.18)*cos(labelAngle), 0]);

        arrowLength = 1.45*force(frameIndex)/maxForce;
        set(forceArrow, 'XData', 0, 'YData', groundY+cartHeight/2, ...
            'UData', arrowLength, 'VData', 0);
        set(forceLabel, 'Position', [0, groundY+cartHeight/2+0.25, 0], ...
            'String', sprintf('input u(t) = %+7.4f N', force(frameIndex)));

        stateString = sprintf([ ...
            'time t       = %6.2f s\n' ...
            'state x1     = theta     = %+8.5f rad\n' ...
            'state x2     = theta_dot = %+8.5f rad/s\n' ...
            'output y     = theta     = %+8.5f rad\n' ...
            'reference r  = %+8.5f rad\n' ...
            'error e=r-y  = %+8.5f rad'], ...
            frameTime(frameIndex), currentTheta, omega(frameIndex), ...
            currentTheta, reference(frameIndex), errorSignal(frameIndex));
        set(stateText, 'String', stateString);

        controlString = sprintf([ ...
            'PD law: u = Kp*e + Kd*de/dt\n' ...
            'Kp = %+7.3f,  Kd = %+7.3f\n' ...
            'P contribution = %+8.5f N\n' ...
            'D contribution = %+8.5f N\n' ...
            'total force u  = %+8.5f N\n' ...
            'plant: theta_ddot=(g/L)theta-u/(mL)\n' ...
            'm=%.3g kg, L=%.3g m, g=%.3g m/s^2'], ...
            Kp, Kd, proportionalForce(frameIndex), ...
            derivativeForce(frameIndex), force(frameIndex), m, L, g);
        set(controlText, 'String', controlString);

        set(liveAngle, 'XData', frameTime(1:frameIndex), ...
            'YData', theta(1:frameIndex));
        set(anglePoint, 'XData', frameTime(frameIndex), ...
            'YData', currentTheta);
        set(liveForce, 'XData', frameTime(1:frameIndex), ...
            'YData', force(1:frameIndex));
        set(forcePoint, 'XData', frameTime(frameIndex), ...
            'YData', force(frameIndex));

        drawnow;
        frame = getframe(figureHandle);
        writeVideo(videoWriter, frame);
    end

    clear writerCleanup;
    clear figureCleanup;
    close_system(modelName, 0);
    fprintf('Created real-time animation: %s\n', videoPath);
end
