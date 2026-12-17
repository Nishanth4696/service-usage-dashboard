import { useState } from 'react';
import { ms, pct } from '../format.js';
import Delta from './Delta.jsx';

const RefreshIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" />
  </svg>
);

const time = (d) => d?.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function StatusBanner({ perService, hasPrior, onRefresh, refreshing, checkedAt }) {
  const [all, setAll] = useState(false);
  const flagged = perService.filter((s) => s.flags.length);
  const shown = all ? flagged : flagged.slice(0, 10);
  const tone = flagged.length ? 'warn' : hasPrior ? 'ok' : 'info';
  const title = flagged.length ? `Needs attention · ${flagged.length} ${flagged.length === 1 ? 'service' : 'services'}`
    : hasPrior ? 'All clear' : 'No comparison';

  return (
    <section className={'status ' + tone} role="status" aria-busy={refreshing}>
      <div className="status-head">
        <span className="dot-indicator" aria-hidden="true" />
        <span className="status-title">{title}</span>
        <span className="status-time">{checkedAt && `Checked ${time(checkedAt)}`}</span>
        <button className={'btn btn-sm' + (refreshing ? ' spinning' : '')} onClick={onRefresh} disabled={refreshing}>
          <RefreshIcon /> {refreshing ? 'Checking…' : 'Refresh'}
        </button>
      </div>

      {flagged.length > 0 ? (
        <ul className="status-list">
          {shown.map((s) => (
            <li key={s.service}>
              <span className="svc"><span className="svc-label">Service</span><code className="svc-name">{s.service}</code></span>
              {s.flags.includes('errors') && (
                <span className="metric">Error rate <b>{pct(s.prev.errorRate)} → {pct(s.last.errorRate)}</b> <Delta v={s.delta.errorRate} /></span>
              )}
              {s.flags.includes('latency') && (
                <span className="metric">p95 <b>{ms(s.prev.p95)} → {ms(s.last.p95)}</b> <Delta v={s.delta.p95} /></span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {flagged.length > shown.length && (
        <div className="status-more"><button className="btn btn-sm" onClick={() => setAll(true)}>Show all {flagged.length.toLocaleString()} flagged</button></div>
      )}
      {flagged.length === 0 && (
        <p className="status-body">
          {hasPrior
            ? 'No service got worse week over week (error rate +50% or p95 +25%).'
            : 'The selected range doesn’t cover the prior week, so there is nothing to compare against. Widen “From” to see changes.'}
        </p>
      )}
    </section>
  );
}
