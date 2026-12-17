import { METRICS } from '../format.js';
import Delta from './Delta.jsx';

export default function KpiCards({ total }) {
  return (
    <div className="cards">
      {Object.entries(METRICS).map(([k, m]) => (
        <div key={k} className="card kpi">
          <div className="label">{m.label}</div>
          <div className="big">{m.fmt(total.last[k])}</div>
          <div className="sub">
            <Delta v={total.delta[k]} incomplete={k === 'cost' && total.incomplete} />
            <span>{total.delta[k] != null ? `vs ${m.fmt(total.prev[k])} prior 7d` : 'no prior week in range'}</span>
          </div>
          <div className="hint">{m.hint}</div>
        </div>
      ))}
    </div>
  );
}
