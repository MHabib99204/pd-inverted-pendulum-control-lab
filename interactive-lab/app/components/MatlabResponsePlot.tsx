import type { MatlabResult } from '../../lib/matlab-contract';

export default function ResponsePlot({ result }: { result: MatlabResult }) {
  const maximum = Math.max(.02, ...result.samples.map(s => Math.max(Math.abs(s.theta), Math.abs(s.reference))));
  const points = result.samples.filter((_, index) => index % Math.ceil(result.samples.length / 300) === 0 || index === result.samples.length - 1);
  const line = (key: 'theta' | 'reference') => points.map(s => `${42 + 546 * s.t / result.duration},${82 - 64 * s[key] / maximum}`).join(' ');
  return (
    <svg className="matlab-response" viewBox="0 0 610 185" role="img" aria-label="Angular response logged by MATLAB Simulink">
      <path d="M42 18V151H590M42 82H590" fill="none" stroke="#354762" />
      <polyline points={line('reference')} fill="none" stroke="#ffb35c" strokeWidth="1.5" strokeDasharray="5 4" />
      <polyline points={line('theta')} fill="none" stroke="#5de1c1" strokeWidth="2" />
      <g fill="#aebbd0" fontSize="12"><text x="7" y="25">{maximum.toPrecision(2)}</text><text x="13" y="86">0</text><text x="42" y="171">0 s</text><text x="553" y="171">{result.duration} s</text><text x="218" y="171">θ — angle</text><text x="370" y="171">r — reference</text></g>
    </svg>
  );
}

