import { useState } from 'react';
import { ms, num, pct, usd } from '../format.js';
import Delta from './Delta.jsx';

const PAGE = 25; // long lists render in steps; flagged services are sorted first by the API so they're always visible

export default function ServiceTable({ perService, hasPrior, onPick }) {
  const [limit, setLimit] = useState(PAGE);
  const shown = perService.slice(0, limit);
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>By service <span className="count">{perService.length.toLocaleString()}</span></h2>
          <p className="muted">Last 7 days of the selection{hasPrior ? ', change vs the 7 before' : ''}. Click a name to filter.</p>
        </div>
      </div>
      <div className="scroll">
        <table>
          <thead><tr><th>Service</th><th className="n">Requests</th><th className="n">Error rate</th><th className="n">p95</th><th className="n">Cost</th><th className="n">$ / 1k req</th></tr></thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.service} className={s.flags.length ? 'flag' : ''}>
                <td><button className="link" onClick={() => onPick(s.service)}>{s.service}</button>{s.flags.length > 0 && <span className="badge">{s.flags.join(' + ')}</span>}</td>
                <td className="n">{num(s.last.requests)}</td>
                <td className="n">{pct(s.last.errorRate)} <Delta v={s.delta.errorRate} /></td>
                <td className="n">{ms(s.last.p95)} <Delta v={s.delta.p95} /></td>
                <td className="n">{usd(s.last.cost)} <Delta v={s.delta.cost} incomplete={s.incomplete} /></td>
                <td className="n">{s.last.costPer1k == null ? '–' : '$' + s.last.costPer1k.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {perService.length > shown.length && (
        <div className="more"><button className="btn btn-sm" onClick={() => setLimit((n) => n + 100)}>Show more ({perService.length - shown.length} hidden)</button></div>
      )}
      {perService.some((s) => s.incomplete) && <p className="muted foot">* a day is missing in one of the two weeks; cost change is compared per day.</p>}
    </section>
  );
}
