export default function DataQuality({ issues }) {
  return (
    <details className="card">
      <summary>Data quality <span className="count">{issues.length}</span> <span className="muted">issues found in the source file and how each was handled</span></summary>
      <ul>{issues.map((i, n) => <li key={n}><code>{i.type}</code> {i.message}</li>)}</ul>
    </details>
  );
}
