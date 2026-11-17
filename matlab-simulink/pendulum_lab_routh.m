function result = pendulum_lab_routh(coefficients)
%PENDULUM_LAB_ROUTH Routh array for this second-order pendulum model.
% Delta(s) = a*s^2+b*s+c, with a=m*L>0. Boundary cases are classified
% separately: zero rows do not establish asymptotic stability.
    validateattributes(coefficients, {'numeric'}, {'vector', 'numel', 3, 'real', 'finite'});
    a = coefficients(1); b = coefficients(2); c = coefficients(3);
    assert(a > 0, 'PendulumLab:Polynomial', 'The leading coefficient must be positive.');
    rows = [a c; b 0; c 0];
    notes = {};
    imaginaryAxisPoles = 0;
    if c == 0
        if b == 0
            imaginaryAxisPoles = 2;
            status = 'unstable';
            notes{end+1} = 'Delta(s)=a*s^2 has a double pole at the origin. In this pendulum state model, nonzero initial angular velocity produces linear angle drift.';
        else
            imaginaryAxisPoles = 1;
            if b > 0, status = 'marginal'; else, status = 'unstable'; end
            notes{end+1} = 'The constant coefficient is zero. Factor out s: one pole is at the origin and the other is -b/a. Ignore the terminal zero when counting RHP sign changes.';
        end
    elseif b == 0
        % An all-zero s^1 row: A(s)=a*s^2+c, so dA/ds=2*a*s.
        rows(2, :) = [2*a 0];
        notes{end+1} = 'The s^1 row is all zero. Using A(s)=a*s^2+c, replace that row by dA/ds=2*a*s, giving [2*a, 0].';
        if c > 0
            imaginaryAxisPoles = 2;
            status = 'marginal';
            notes{end+1} = 'The poles are a simple imaginary-axis pair. Oscillations do not decay; this is not asymptotically stable.';
        else
            status = 'unstable';
            notes{end+1} = 'The auxiliary polynomial has a symmetric real pair, including one positive pole. A zero row does not necessarily mean marginal stability.';
        end
    elseif b > 0 && c > 0
        status = 'stable';
        notes{end+1} = 'All first-column entries are positive: both closed-loop poles are strictly in the left half-plane.';
    else
        status = 'unstable';
        notes{end+1} = 'First-column sign changes identify the number of right-half-plane closed-loop poles.';
    end
    column = rows(:, 1);
    signs = sign(column(column ~= 0));
    changes = sum(signs(1:end-1) ~= signs(2:end));
    result = struct('coefficients', reshape(coefficients, 1, []), ...
        'rows', rows, 'firstColumn', column', 'signChanges', changes, ...
        'rightHalfPlanePoles', changes, 'imaginaryAxisPoles', imaginaryAxisPoles, ...
        'status', status, 'notes', {notes});
end
