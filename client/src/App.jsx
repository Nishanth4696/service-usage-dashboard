import { useEffect, useRef, useState } from 'react';
import { get, qs } from './api.js';
import Toolbar from './components/Toolbar.jsx';
import StatusBanner from './components/StatusBanner.jsx';
import KpiCards from './components/KpiCards.jsx';
import TrendChart from './components/TrendChart.jsx';
import ServiceTable from './components/ServiceTable.jsx';
import DataQuality from './components/DataQuality.jsx';

const EMPTY = { service: '', from: '', to: '' };

export default function App() {
  const [meta, setMeta] = useState(null);
  const [issues, setIssues] = useState([]);
  const [f, setF] = useState(EMPTY);
  const [sum, setSum] = useState(null);
  const [series, setSeries] = useState([]);
  const [err, setErr] = useState('');
  const [reload, setReload] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [checkedAt, setCheckedAt] = useState(null);
  const spin = useRef(false); // only the Refresh button waits for its animation

  useEffect(() => {
    Promise.all([get('/api/meta'), get('/api/issues')]).then(([m, i]) => { setMeta(m); setIssues(i); }).catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    let live = true; // ignore stale responses when filters change quickly
    if (f.from && f.to && f.from > f.to) { setErr('“From” must be on or before “To”.'); setSum(null); setSeries([]); return; }
    setErr('');
    const minSpin = new Promise((r) => setTimeout(r, spin.current ? 600 : 0));
    spin.current = false;
    Promise.all([get('/api/summary?' + qs(f)), get('/api/timeseries?' + qs(f)), minSpin])
      .then(([s, t]) => { if (live) { setSum(s); setSeries(t); setCheckedAt(new Date()); } })
      .catch((e) => { if (live) { setErr(e.message); setSum(null); setSeries([]); } })
      .finally(() => live && setRefreshing(false));
    return () => { live = false; };
  }, [f, reload]);

  const pick = (service) => setF({ ...f, service });
  const refresh = () => { spin.current = true; setRefreshing(true); setReload((n) => n + 1); };
  const hasPrior = sum?.total?.delta.errorRate != null;

  return (
    <>
      <Toolbar meta={meta} sum={sum} f={f} setF={setF} onReset={() => setF(EMPTY)} />
      <main>
        {err && <div className="alert err" role="alert">{err}</div>}
        {!sum && !err && <p className="muted">Loading…</p>}
        {sum?.empty && <div className="card empty">No data for this selection.</div>}
        {sum && !sum.empty && (
          <>
            <StatusBanner perService={sum.perService} hasPrior={hasPrior} onRefresh={refresh} refreshing={refreshing} checkedAt={checkedAt} />
            <KpiCards total={sum.total} />
            <TrendChart data={series} service={f.service} />
            <ServiceTable perService={sum.perService} hasPrior={hasPrior} onPick={pick} />
          </>
        )}
        <DataQuality issues={issues} />
      </main>
    </>
  );
}
