import type { MatlabResult } from '../../lib/matlab-contract';

export default function ResponsePlot({ result }: { result: MatlabResult }) {
  const maximum = Math.max(.02, ...result.samples.map(s => Math.max(Math.abs(s.theta), Math.abs(s.reference))));
  const points = result.samples.filter((_, index) => index % Math.ceil(result.samples.length / 300) === 0 || index === result.samples.length - 1);
  const left = 82, right = 586, top = 46, bottom = 206;
  const mapY = (value: number) => (top + bottom) / 2 - (bottom - top) / 2 * value / maximum;
  const line = (key: 'theta' | 'reference') => points.map(s => `${left + (right - left) * s.t / result.duration},${mapY(s[key])}`).join(' ');
  return (
    <div className="matlab-response-shell" tabIndex={0} aria-label="Scrollable MATLAB time-response plot">
    <svg className="matlab-response" viewBox="0 0 610 260" role="img" aria-label="Angular response logged by MATLAB Simulink. Horizontal axis: time t (s). Vertical axis: angle theta and reference r (rad).">
      <g fontSize="12">
        <path d="M150 22H175" stroke="#5de1c1" strokeWidth="2" /><text x="182" y="26" fill="#5de1c1">θ(t) — angle</text>
        <path d="M338 22H363" stroke="#ffb35c" strokeWidth="1.5" strokeDasharray="5 4" /><text x="370" y="26" fill="#ffb35c">r(t) — reference</text>
      </g>
      <path d={`M${left} ${top}H${right}V${bottom}H${left}ZM${left} ${mapY(0)}H${right}`} fill="none" stroke="#354762" />
      <polyline points={line('reference')} fill="none" stroke="#ffb35c" strokeWidth="1.5" strokeDasharray="5 4" />
      <polyline points={line('theta')} fill="none" stroke="#5de1c1" strokeWidth="2" />
      <g fill="#aebbd0" fontSize="11">
        {[maximum, 0, -maximum].map(value => <text key={value} x={left - 9} y={mapY(value) + 4} textAnchor="end">{Number(value.toPrecision(2))}</text>)}
        {[0, result.duration / 2, result.duration].map(time => <text key={time} x={left + (right - left) * time / result.duration} y={bottom + 18} textAnchor="middle">{Number(time.toPrecision(3))}</text>)}
      </g>
      <g fill="#d7e2ef" fontSize="13" textAnchor="middle">
        <text x={(left + right) / 2} y="248">Time t (s)</text>
        <text transform={`translate(22 ${(top + bottom) / 2}) rotate(-90)`}>Angle θ, r (rad)</text>
      </g>
    </svg>
    </div>
  );
}

