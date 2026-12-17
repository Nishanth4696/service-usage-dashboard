export const pct = (n) => (n == null ? '–' : (n * 100).toFixed(2) + '%');
export const ms = (n) => (n == null ? '–' : Math.round(n).toLocaleString() + ' ms');
export const usd = (n) => (n == null ? '–' : '$' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const num = (n) => (n == null ? '–' : n.toLocaleString());
export const short = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const isWeekend = (d) => [0, 6].includes(new Date(d + 'T00:00:00Z').getUTCDay());

export const METRICS = {
  errorRate: { label: 'Error rate', fmt: pct, hint: 'errors ÷ requests' },
  p95: { label: 'p95 latency', fmt: ms, hint: 'request-weighted, approx.' },
  cost: { label: 'Cost', fmt: usd, hint: 'change is per day' },
};
