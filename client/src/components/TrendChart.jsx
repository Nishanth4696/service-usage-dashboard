import { useState } from 'react';
import { METRICS, isWeekend, short } from '../format.js';

function Chart({ data, metric }) {
  const pts = data.filter((d) => d[metric] != null);
  if (pts.length < 2) return <p className="muted">Not enough days to draw a trend.</p>;
  const W = 900, H = 220, L = 64, R = 12, T = 12, B = 28;
  const max = pts.reduce((m, d) => Math.max(m, d[metric]), 0) || 1, mag = 10 ** Math.floor(Math.log10(max));
  const hi = Math.ceil((max / mag) * 2) / 2 * mag; // round up to a tidy axis max
  const x = (i) => L + (i * (W - L - R)) / (pts.length - 1);
  const y = (v) => T + (1 - v / hi) * (H - T - B);
  const step = (W - L - R) / (pts.length - 1);
  const line = pts.map((d, i) => `${x(i)},${y(d[metric])}`).join(' ');
  const xLabels = [0, Math.floor((pts.length - 1) / 2), pts.length - 1];
  const fmt = METRICS[metric].fmt;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${METRICS[metric].label} by day`}>
      {pts.length <= 120 && pts.map((d, i) => isWeekend(d.date) && (
        <rect key={'w' + d.date} className="weekend" x={Math.max(L, x(i) - step / 2)} y={T}
          width={Math.min(W - R, x(i) + step / 2) - Math.max(L, x(i) - step / 2)} height={H - T - B} />
      ))}
      {[0, hi / 2, hi].map((t) => (
        <g key={t}>
          <line className="grid" x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
          <text className="axis" x={L - 8} y={y(t) + 4} textAnchor="end">{fmt(t)}</text>
        </g>
      ))}
      {xLabels.map((i) => (
        <text key={i} className="axis" x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}>{short(pts[i].date)}</text>
      ))}
      <polygon className="area" points={`${x(0)},${y(0)} ${line} ${x(pts.length - 1)},${y(0)}`} />
      <polyline className="line" points={line} />
      {pts.length <= 90 && pts.map((d, i) => ( /* past ~3 months, dots just clutter the line */
        <circle key={d.date} className="dot" cx={x(i)} cy={y(d[metric])} r="3.5"><title>{d.date}: {fmt(d[metric])}</title></circle>
      ))}
    </svg>
  );
}

export default function TrendChart({ data, service }) {
  const [metric, setMetric] = useState('errorRate');
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Daily {METRICS[metric].label.toLowerCase()}</h2>
          <p className="muted">{service || 'All services'} · <span className="swatch" /> weekends run ~40% lighter</p>
        </div>
        <div className="seg" role="group" aria-label="Trend metric">
          {Object.entries(METRICS).map(([k, m]) => (
            <button key={k} aria-pressed={metric === k} onClick={() => setMetric(k)}>{m.label}</button>
          ))}
        </div>
      </div>
      <Chart data={data} metric={metric} />
    </section>
  );
}
