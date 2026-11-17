function tests = test_lab_analysis
% Run with MATLAB: runtests('tests/test_lab_analysis.m'). No Simulink needed.
    tests = functiontests(localfunctions);
end

function testRouthStabilityAndBoundaryCases(testCase)
    cases = { [1 4 9.81], 'stable', 0, 0; ...
        [1 4 -1], 'unstable', 1, 0; [1 -4 9.81], 'unstable', 2, 0; ...
        [1 0 4], 'marginal', 0, 2; [1 0 -4], 'unstable', 1, 0; ...
        [1 4 0], 'marginal', 0, 1; [1 -4 0], 'unstable', 1, 1; ...
        [1 0 0], 'unstable', 0, 2 };
    for index = 1:size(cases, 1)
        r = pendulum_lab_routh(cases{index, 1});
        verifyEqual(testCase, r.status, cases{index, 2});
        verifyEqual(testCase, r.rightHalfPlanePoles, cases{index, 3});
        verifyEqual(testCase, r.imaginaryAxisPoles, cases{index, 4});
    end
    r = pendulum_lab_routh([2 0 8]);
    verifyEqual(testCase, r.rows, [2 8; 4 0; 8 0]);
end

function testRouthRequestNeedsNoControlToolboxOrSimulink(testCase)
    r = analyze(request('routh'));
    verifyEqual(testCase, r.engine, 'MATLAB');
    verifyFalse(testCase, isfield(r, 'image'));
    verifyEqual(testCase, r.routh.coefficients(:)', [1 4 9.81], 'AbsTol', 1e-12);
    verifyEqual(testCase, r.routh.status, 'stable');
    actual = sort([r.poles.real]' + 1i*[r.poles.imag]');
    verifyEqual(testCase, actual, sort(roots([1 4 9.81])), 'AbsTol', 1e-12);
end

function testNativePlotExports(testCase)
    assumeTrue(testCase, ~isempty(ver('control')) && logical(license('test', 'Control_Toolbox')));
    for kind = {'bode', 'nyquist', 'root-locus'}
        r = analyze(request(kind{1}));
        bytes = matlab.net.base64decode(r.image.base64);
        verifyEqual(testCase, reshape(uint8(bytes(1:8)), 1, []), uint8([137 80 78 71 13 10 26 10]));
        verifyEqual(testCase, r.analysis, kind{1});
        verifyEqual(testCase, r.image.mime, 'image/png');
        verifyEqual(testCase, r.routh.status, 'stable');
    end
end

function testProportionalOnlyAndZeroControllers(testCase)
    assumeTrue(testCase, ~isempty(ver('control')) && logical(license('test', 'Control_Toolbox')));
    q = request('root-locus'); q.parameters.Kd = 0;
    r = analyze(q);
    verifyEqual(testCase, r.routh.status, 'marginal');
    q.parameters.Kp = 0;
    verifyError(testCase, @() analyze(q), 'PendulumLab:ZeroController');
    q.analysis = 'bode';
    r = analyze(q);
    verifyTrue(testCase, isfield(r, 'image'));
end

function q = request(kind)
    q = struct('schemaVersion', 1, 'analysis', kind, ...
        'parameters', struct('g', 9.81, 'L', 1, 'm', 1, 'Kp', -19.62, 'Kd', -4, 'reference', 0, 'disturbance', 0), ...
        'frequency', struct('min', .01, 'max', 1000), 'gainMax', 10);
end

function result = analyze(q)
    folder = tempname; mkdir(folder);
    cleanup = onCleanup(@() rmdir(folder, 's')); %#ok<NASGU>
    input = fullfile(folder, 'request.json'); output = fullfile(folder, 'response.json');
    fid = fopen(input, 'w'); fprintf(fid, '%s', jsonencode(q)); fclose(fid);
    pendulum_lab_analyze(input, output);
    result = jsondecode(fileread(output));
end
