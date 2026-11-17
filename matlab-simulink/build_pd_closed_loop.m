function modelPath = build_pd_closed_loop(outputDirectory)
%BUILD_PD_CLOSED_LOOP Create the general PD closed-loop Simulink model.
%
% Plant:
%   theta_ddot = (g/L)*theta - (1/(m*L))*u
%
% Controller and feedback convention:
%   e = r - theta
%   u = Kp*e + Kd*de/dt
%
% The negative input coefficient in the plant means stabilizing gains under
% this convention satisfy Kp < -m*g and Kd < 0.

    scriptDir = fileparts(mfilename('fullpath'));
    if nargin < 1
        outputDirectory = scriptDir;
    end
    if ~isfolder(outputDirectory)
        error('PendulumLab:OutputDirectory', 'The model output directory does not exist.');
    end
    modelName = 'pd_inverted_pendulum_closed_loop';
    modelPath = fullfile(outputDirectory, [modelName '.slx']);

    if bdIsLoaded(modelName)
        close_system(modelName, 0);
    end

    if isfile(modelPath)
        delete(modelPath);
    end

    new_system(modelName);

    % Persisted default parameters in the model workspace. These values
    % produce an asymptotically stable regulation example.
    modelWorkspace = get_param(modelName, 'ModelWorkspace');
    assignin(modelWorkspace, 'm',      1.0);       % kg
    assignin(modelWorkspace, 'L',      1.0);       % m
    assignin(modelWorkspace, 'g',      9.81);      % m/s^2
    assignin(modelWorkspace, 'Kp',    -19.62);     % N/rad
    assignin(modelWorkspace, 'Kd',     -4.0);      % N*s/rad
    assignin(modelWorkspace, 'theta0',  0.10);     % rad
    assignin(modelWorkspace, 'omega0',  0.0);      % rad/s
    assignin(modelWorkspace, 'rFinal',  0.0);      % rad
    assignin(modelWorkspace, 'tStep',   1.0);      % s
    assignin(modelWorkspace, 'Tstop',  10.0);      % s

    set_param(modelName, ...
        'SolverType', 'Variable-step', ...
        'Solver', 'ode45', ...
        'StopTime', 'Tstop', ...
        'MaxStep', '0.01', ...
        'ReturnWorkspaceOutputs', 'on');

    % Sources and feedback junction.
    add_block('simulink/Sources/Step', [modelName '/Reference r'], ...
        'Time', 'tStep', 'Before', '0', 'After', 'rFinal', ...
        'Position', [35 100 65 130]);

    add_block('simulink/Math Operations/Sum', [modelName '/Error e = r - theta'], ...
        'Inputs', '+-', 'IconShape', 'round', ...
        'Position', [115 92 145 138]);

    % Ideal PD controller shown explicitly as parallel P and D paths.
    add_block('simulink/Math Operations/Gain', [modelName '/Proportional Kp'], ...
        'Gain', 'Kp', ...
        'Position', [205 55 290 90]);

    add_block('simulink/Continuous/Derivative', [modelName '/Derivative d-dt'], ...
        'Position', [195 145 235 175]);

    add_block('simulink/Math Operations/Gain', [modelName '/Derivative Kd'], ...
        'Gain', 'Kd', ...
        'Position', [260 142 345 178]);

    add_block('simulink/Math Operations/Sum', [modelName '/PD sum'], ...
        'Inputs', '++', 'IconShape', 'round', ...
        'Position', [385 88 415 132]);

    % State-space plant uses the exact A, B, C, D expressions.
    add_block('simulink/Continuous/State-Space', [modelName '/Plant A B C D'], ...
        'A', '[0 1; g/L 0]', ...
        'B', '[0; -1/(m*L)]', ...
        'C', '[1 0]', ...
        'D', '0', ...
        'X0', '[theta0; omega0]', ...
        'Position', [485 79 615 141]);

    % Display and logged outputs.
    add_block('simulink/Signal Routing/Mux', [modelName '/Mux r theta u'], ...
        'Inputs', '3', ...
        'Position', [685 45 690 155]);

    add_block('simulink/Sinks/Scope', [modelName '/Scope r theta u'], ...
        'Position', [745 75 805 125]);

    add_block('simulink/Sinks/To Workspace', [modelName '/Log reference'], ...
        'VariableName', 'r_ts', 'SaveFormat', 'Timeseries', ...
        'Position', [705 180 805 210]);

    add_block('simulink/Sinks/To Workspace', [modelName '/Log theta'], ...
        'VariableName', 'theta_ts', 'SaveFormat', 'Timeseries', ...
        'Position', [650 235 750 265]);

    add_block('simulink/Sinks/To Workspace', [modelName '/Log control u'], ...
        'VariableName', 'u_ts', 'SaveFormat', 'Timeseries', ...
        'Position', [440 215 540 245]);

    add_block('simulink/Sinks/To Workspace', [modelName '/Log error'], ...
        'VariableName', 'e_ts', 'SaveFormat', 'Timeseries', ...
        'Position', [175 235 275 265]);

    % Signal connections.
    add_line(modelName, 'Reference r/1', 'Error e = r - theta/1', 'autorouting', 'on');
    add_line(modelName, 'Error e = r - theta/1', 'Proportional Kp/1', 'autorouting', 'on');
    add_line(modelName, 'Error e = r - theta/1', 'Derivative d-dt/1', 'autorouting', 'on');
    add_line(modelName, 'Proportional Kp/1', 'PD sum/1', 'autorouting', 'on');
    add_line(modelName, 'Derivative d-dt/1', 'Derivative Kd/1', 'autorouting', 'on');
    add_line(modelName, 'Derivative Kd/1', 'PD sum/2', 'autorouting', 'on');
    add_line(modelName, 'PD sum/1', 'Plant A B C D/1', 'autorouting', 'on');
    add_line(modelName, 'Plant A B C D/1', 'Error e = r - theta/2', 'autorouting', 'on');

    add_line(modelName, 'Reference r/1', 'Mux r theta u/1', 'autorouting', 'on');
    add_line(modelName, 'Plant A B C D/1', 'Mux r theta u/2', 'autorouting', 'on');
    add_line(modelName, 'PD sum/1', 'Mux r theta u/3', 'autorouting', 'on');
    add_line(modelName, 'Mux r theta u/1', 'Scope r theta u/1', 'autorouting', 'on');

    add_line(modelName, 'Reference r/1', 'Log reference/1', 'autorouting', 'on');
    add_line(modelName, 'Plant A B C D/1', 'Log theta/1', 'autorouting', 'on');
    add_line(modelName, 'PD sum/1', 'Log control u/1', 'autorouting', 'on');
    add_line(modelName, 'Error e = r - theta/1', 'Log error/1', 'autorouting', 'on');

    % Helpful signal labels in the diagram.
    set_param(get_param([modelName '/PD sum'], 'PortHandles').Outport, 'Name', 'u');
    set_param(get_param([modelName '/Plant A B C D'], 'PortHandles').Outport, 'Name', 'theta');

    save_system(modelName, modelPath);

    % Update the compiled diagram once so block/parameter errors are caught.
    set_param(modelName, 'SimulationCommand', 'update');
    save_system(modelName, modelPath);
    close_system(modelName, 0);

    fprintf('Created: %s\n', modelPath);
end

