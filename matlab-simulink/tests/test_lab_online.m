function tests = test_lab_online
    tests = functiontests(localfunctions);
end

function testOnlineRouthRoundTrip(testCase)
    q = struct('schemaVersion', 1, 'workflow', 'matlab-online', ...
        'jobId', '11111111-2222-4333-8444-555555555555', 'createdAt', '2026-11-17T12:00:00.000Z', ...
        'parameterSource', 'current', 'operation', 'analyze', ...
        'request', struct('schemaVersion', 1, 'analysis', 'routh', ...
            'parameters', struct('g', 9.81, 'L', 1, 'm', 1, 'Kp', -19.62, 'Kd', -4, 'reference', 0, 'disturbance', 0), ...
            'frequency', struct('min', .01, 'max', 1000), 'gainMax', 10));
    input = [tempname '.json'];
    cleanup = onCleanup(@() delete(input)); %#ok<NASGU>
    fid = fopen(input, 'w'); fprintf(fid, '%s', jsonencode(q)); fclose(fid);
    output = pendulum_lab_online(input);
    outputCleanup = onCleanup(@() delete(output)); %#ok<NASGU>
    result = jsondecode(fileread(output));
    verifyEqual(testCase, result.job, q);
    verifyEqual(testCase, result.workflow, 'matlab-online');
    verifyEqual(testCase, result.result.routh.status, 'stable');
    verifyEqual(testCase, result.result.routh.coefficients(:)', [1 4 9.81], 'AbsTol', 1e-12);
end

function testUnknownOperationsCannotExecute(testCase)
    q = struct('schemaVersion', 1, 'workflow', 'matlab-online', ...
        'jobId', '11111111-2222-4333-8444-555555555555', 'createdAt', '2026-11-17T12:00:00Z', ...
        'parameterSource', 'current', 'operation', 'system', 'request', struct());
    input = [tempname '.json']; cleanup = onCleanup(@() delete(input)); %#ok<NASGU>
    fid = fopen(input, 'w'); fprintf(fid, '%s', jsonencode(q)); fclose(fid);
    verifyError(testCase, @() pendulum_lab_online(input), 'PendulumLab:OnlineJob');
end
