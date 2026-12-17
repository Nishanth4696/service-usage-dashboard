export default function DataQuality({ issues }) {
  const { total, counts, items } = issues;
  return (
    <details className="card">
      <summary>Data quality <span className="count">{total.toLocaleString()}</span> <span className="muted">issues found in the source file and how each was handled</span></summary>
      <div className="dq-counts">
        {Object.entries(counts).map(([type, n]) => <span key={type} className="dq-chip"><code>{type}</code> {n.toLocaleString()}</span>)}
      </div>
      <ul>{items.map((i, n) => <li key={n}><code>{i.type}</code> {i.message}</li>)}</ul>
      {total > items.length && <p className="muted foot">Showing the first {items.length} of {total.toLocaleString()}.</p>}
    </details>
  );
}
