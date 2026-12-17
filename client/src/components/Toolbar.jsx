import { short } from '../format.js';
import Select from './Select.jsx';

export default function Toolbar({ meta, sum, f, setF, onReset }) {
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const badRange = !!(f.from && f.to && f.from > f.to);
  const dirty = f.service || f.from || f.to;
  return (
    <div className="topbar">
      <div className="topbar-inner">
        <div>
          <h1>
            <span className="logo" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17l5-5 4 4 8-8" /></svg>
            </span>
            Service usage
          </h1>
          <p className="muted">
            {!meta ? 'Loading…' : meta.range.min ? `${short(meta.range.min)} – ${short(meta.range.max)} · ${meta.services.length.toLocaleString()} services` : 'No data loaded'}
            {sum?.hasPrior && <> · last 7 days to {short(sum.anchor)} vs the 7 before</>}
          </p>
        </div>
        <div className="filters">
          <Select label="Service" value={f.service} onChange={(service) => setF({ ...f, service })}
            options={[{ value: '', label: 'All services' }, ...(meta?.services ?? []).map((s) => ({ value: s, label: s }))]} />
          <div className={'range' + (badRange ? ' invalid' : '')}>
            <label className="field date">
              <span>From</span>
              <input type="date" value={f.from} min={meta?.range.min} max={meta?.range.max} aria-invalid={badRange} onChange={set('from')} />
            </label>
            <span className="range-sep" aria-hidden="true">→</span>
            <label className="field date">
              <span>To</span>
              <input type="date" value={f.to} min={meta?.range.min} max={meta?.range.max} aria-invalid={badRange} onChange={set('to')} />
            </label>
          </div>
          <button className="btn primary" disabled={!dirty} onClick={onReset}>Reset</button>
        </div>
      </div>
    </div>
  );
}
