export default function Delta({ v, incomplete }) {
  if (v == null) return null;
  const flat = Math.abs(v) < 0.005;
  const cls = flat ? '' : v > 0.05 ? 'bad' : v < -0.05 ? 'good' : '';
  return (
    <span className={'delta ' + cls} title={incomplete ? 'The two weeks have a different number of rows (missing data)' : undefined}>
      {flat ? '±0%' : (v > 0 ? '+' : '−') + Math.abs(v * 100).toFixed(0) + '%'}{incomplete && '*'}
    </span>
  );
}
