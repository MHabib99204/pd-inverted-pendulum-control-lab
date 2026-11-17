function pendulum_lab_capabilities(~, responsePath)
%PENDULUM_LAB_CAPABILITIES Report the installed products and license availability.
    simulinkVersion = ver('simulink');
    controlVersion = ver('control');
    result = struct( ...
        'matlabVersion', version, 'release', version('-release'), ...
        'simulink', product(simulinkVersion, 'Simulink'), ...
        'controlSystemToolbox', product(controlVersion, 'Control_Toolbox'));
    file = fopen(responsePath, 'w', 'n', 'UTF-8');
    if file < 0, error('PendulumLab:Output', 'Cannot write the capability response.'); end
    cleanup = onCleanup(@() fclose(file)); %#ok<NASGU>
    fprintf(file, '%s', jsonencode(result));
end

function result = product(info, feature)
    installed = ~isempty(info);
    versionText = '';
    if installed, versionText = info(1).Version; end
    result = struct('installed', installed, 'licensed', logical(license('test', feature)), 'version', versionText);
end
