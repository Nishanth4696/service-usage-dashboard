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
  const [issues, setIssues] = useState(null);
  const [f, setF] = useState(EMPTY);
  const [sum, setSum] = useState(null);
  const [series, setSeries] = useState([]);
  const [err, setErr] = useState('');
  const [metaErr, setMetaErr] = useState('');
  const [reload, setReload] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [checkedAt, setCheckedAt] = useState(null);
  const spin = useRef(false); // only the Refresh button waits for its animation

  useEffect(() => {
    Promise.all([get('/api/meta'), get('/api/issues')]).then(([m, i]) => { setMeta(m); setIssues(i); }).catch((e) => setMetaErr(e.message));
  }, []);

  useEffect(() => {
    const ctl = new AbortController(); // a newer filter change cancels the request still in flight
    if (f.from && f.to && f.from > f.to) { setErr('“From” must be on or before “To”.'); setSum(null); setSeries([]); return; }
    setErr('');
    const minSpin = new Promise((r) => setTimeout(r, spin.current ? 600 : 0));
    spin.current = false;
    Promise.all([get('/api/summary?' + qs(f), ctl.signal), get('/api/timeseries?' + qs(f), ctl.signal), minSpin])
      .then(([s, t]) => { setSum(s); setSeries(t); setCheckedAt(new Date()); })
      .catch((e) => { if (e.name !== 'AbortError') { setErr(e.message); setSum(null); setSeries([]); } })
      .finally(() => !ctl.signal.aborted && setRefreshing(false));
    return () => ctl.abort();
  }, [f, reload]);

  const pick = (service) => setF({ ...f, service });
  const refresh = () => { spin.current = true; setRefreshing(true); setReload((n) => n + 1); };
  const hasPrior = !!sum?.hasPrior;

  return (
    <>
      <Toolbar meta={meta} sum={sum} f={f} setF={setF} onReset={() => setF(EMPTY)} />
      <main>
        {metaErr && <div className="alert err" role="alert">Could not load the service list: {metaErr}</div>}
        {err && <div className="alert err" role="alert">{err}</div>}
        {!sum && !err && <p className="muted">Loading…</p>}
        {sum?.empty && <div className="card empty">No data for this selection.</div>}
        {sum && !sum.empty && (
          <>
            <StatusBanner key={qs(f)} perService={sum.perService} hasPrior={hasPrior} onRefresh={refresh} refreshing={refreshing} checkedAt={checkedAt} />
            <KpiCards total={sum.total} hasPrior={hasPrior} />
            <TrendChart data={series} service={f.service} />
            <ServiceTable key={qs(f)} perService={sum.perService} hasPrior={hasPrior} onPick={pick} />
          </>
        )}
        {issues && <DataQuality issues={issues} />}
      </main>
    </>
  );
}
