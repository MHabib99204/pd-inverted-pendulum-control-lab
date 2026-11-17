function tests = test_lab_bridge
% Run on a licensed installation: runtests('tests/test_lab_bridge.m')
    tests = functiontests(localfunctions);
end

function testActualSimulinkRegulation(testCase)
    assumeTrue(testCase, ~isempty(ver('simulink')) && logical(license('test', 'Simulink')));
    folder = tempname;
    mkdir(folder);
    cleanup = onCleanup(@() rmdir(folder, 's')); %#ok<NASGU>
    request = struct('schemaVersion', 1, 'parameters', struct( ...
        'g', 9.81, 'L', 1, 'm', 1, 'Kp', -19.62, 'Kd', -4, ...
        'reference', 0, 'disturbance', 0), ...
        'initialState', struct('theta', .1, 'omega', 0), 'duration', 2, 'sampleTime', .01);
    input = fullfile(folder, 'request.json');
    output = fullfile(folder, 'response.json');
    fid = fopen(input, 'w');
    fprintf(fid, '%s', jsonencode(request));
    fclose(fid);
    pendulum_lab_run(input, output);
    result = jsondecode(fileread(output));
    t = [result.samples.t]';
    theta = [result.samples.theta]';
    omega = [result.samples.omega]';
    frequency = sqrt(9.81 - 4);
    expectedTheta = .1 * exp(-2*t) .* (cos(frequency*t) + 2/frequency*sin(frequency*t));
    expectedOmega = -.981/frequency * exp(-2*t) .* sin(frequency*t);
    verifyEqual(testCase, result.engine, 'MATLAB/Simulink');
    verifyEqual(testCase, numel(t), 201);
    verifyLessThan(testCase, max(abs(theta - expectedTheta)), 2e-3);
    verifyLessThan(testCase, max(abs(omega - expectedOmega)), 5e-3);
end
