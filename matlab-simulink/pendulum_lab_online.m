function resultPath = pendulum_lab_online(jobPath)
%PENDULUM_LAB_ONLINE Run a downloaded lab job in MATLAB Online.
% Upload this folder and the .job.json file to MATLAB Drive. Run
% pendulum_lab_online to choose a job, or pass its full path explicitly.
% Download the printed .result.json file and load it in the interactive lab.
    if nargin == 0
        [name, folder] = uigetfile('*.json', 'Choose a pendulum .job.json file from MATLAB Drive');
        if isequal(name, 0), resultPath = ''; return; end
        jobPath = fullfile(folder, name);
    end
    info = dir(jobPath);
    assert(isscalar(info) && ~info.isdir && info.bytes <= 8192, ...
        'PendulumLab:OnlineJob', 'Select a lab job file no larger than 8 KB.');
    job = jsondecode(fileread(jobPath));
    validateJob(job);
    scriptDirectory = fileparts(mfilename('fullpath'));
    addpath(scriptDirectory);
    workDirectory = tempname; mkdir(workDirectory);
    cleanup = onCleanup(@() cleanJob(workDirectory)); %#ok<NASGU>
    requestPath = fullfile(workDirectory, 'request.json');
    responsePath = fullfile(workDirectory, 'response.json');
    writeJson(requestPath, job.request);

    fprintf('Running %s job %s in MATLAB %s ...\n', job.operation, job.jobId, version('-release'));
    % Only these fixed entry points can run. Job contents are data, never code.
    switch job.operation
        case 'check'
            pendulum_lab_capabilities(requestPath, responsePath);
        case 'simulate'
            pendulum_lab_run(requestPath, responsePath);
        case 'analyze'
            pendulum_lab_analyze(requestPath, responsePath);
    end
    result = jsondecode(fileread(responsePath));
    response = struct('schemaVersion', 1, 'workflow', 'matlab-online', 'job', job, 'result', result);
    outputDirectory = fullfile(scriptDirectory, 'online-results');
    if ~isfolder(outputDirectory), mkdir(outputDirectory); end
    % Re-running a job keeps previous outputs instead of overwriting them.
    [~, uniqueName] = fileparts(tempname);
    resultPath = fullfile(outputDirectory, [job.jobId '-' uniqueName '.result.json']);
    writeJson(resultPath, response);
    fprintf('\nCompleted. Result file:\n%s\n', resultPath);
    fprintf('Download that file from MATLAB Drive. In the lab, click Load MATLAB Online result.\n');
end

function validateJob(job)
    assert(isstruct(job) && isscalar(job) && isfield(job, 'schemaVersion') && isequal(job.schemaVersion, 1) && ...
        isfield(job, 'workflow') && strcmp(job.workflow, 'matlab-online'), 'PendulumLab:OnlineJob', 'Not a MATLAB Online lab job.');
    assert(isfield(job, 'jobId') && ischar(job.jobId) && ...
        ~isempty(regexp(job.jobId, '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', 'once')), ...
        'PendulumLab:OnlineJob', 'Invalid job ID.');
    assert(isfield(job, 'createdAt') && ischar(job.createdAt) && numel(job.createdAt) <= 40, 'PendulumLab:OnlineJob', 'Missing job creation time.');
    assert(isfield(job, 'parameterSource') && ischar(job.parameterSource) && any(strcmp(job.parameterSource, {'current', 'last-simulation'})), ...
        'PendulumLab:OnlineJob', 'Invalid parameter source.');
    assert(isfield(job, 'operation') && ischar(job.operation) && any(strcmp(job.operation, {'check', 'simulate', 'analyze'})), ...
        'PendulumLab:OnlineJob', 'Unsupported operation.');
    assert(isfield(job, 'request') && isstruct(job.request) && isscalar(job.request), 'PendulumLab:OnlineJob', 'Missing job settings.');
    % Each MATLAB entry point validates its own numerical request before running.
end

function writeJson(filename, value)
    file = fopen(filename, 'w', 'n', 'UTF-8');
    if file < 0, error('PendulumLab:Output', 'Cannot write %s.', filename); end
    cleanup = onCleanup(@() fclose(file)); %#ok<NASGU>
    fprintf(file, '%s', jsonencode(value));
end

function cleanJob(folder)
    if ~isfolder(folder), return; end
    try
        rmdir(folder, 's');
    catch
        warning('PendulumLab:Cleanup', 'Temporary job folder remains in use: %s. Result/error is preserved.', folder);
    end
end
