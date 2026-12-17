// Aggregation rules: rates from sums (never mean of rates), p95 request-weighted (approximate).
const DAY = 864e5;
export const shift = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * DAY).toISOString().slice(0, 10);

export function aggregate(rows) {
  let requests = 0, errors = 0, cost = 0, costReq = 0, costDays = 0, p95w = 0, p95Req = 0;
  for (const r of rows) {
    requests += r.requests;
    errors += r.errors;
    if (r.cost_usd != null) { cost += r.cost_usd; costReq += r.requests; costDays++; }
    if (r.p95_ms != null) { p95w += r.p95_ms * r.requests; p95Req += r.requests; }
  }
  return {
    requests, errors, cost: costDays ? round(cost, 2) : null, days: rows.length,
    costPerDay: costDays ? cost / costDays : null,
    errorRate: requests ? errors / requests : null,
    p95: p95Req ? Math.round(p95w / p95Req) : null,
    costPer1k: costReq ? round((cost / costReq) * 1000, 4) : null,
  };
}
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
const rel = (a, b) => (a == null || b == null || b === 0 ? null : (a - b) / b);

export function filterRows(rows, { service, from, to }) {
  return rows.filter((r) => (!service || r.service === service) && (!from || r.date >= from) && (!to || r.date <= to));
}

// Thresholds for "getting worse": relative change last 7 days vs the 7 before.
// A service at 0 errors has no % change, so it's flagged once it reaches ERROR_FLOOR instead.
export const THRESH = { errorRate: 0.5, p95: 0.25 };
export const ERROR_FLOOR = 0.001; // 0.1%

export function compare(rows, anchor, hasPrior = true) {
  const lastFrom = shift(anchor, -7), prevFrom = shift(anchor, -14);
  return compareWindows(
    rows.filter((r) => r.date > lastFrom && r.date <= anchor),
    rows.filter((r) => r.date > prevFrom && r.date <= lastFrom),
    hasPrior,
  );
}

function compareWindows(lastRows, prevRows, hasPrior) {
  const last = aggregate(lastRows);
  if (!hasPrior) return { last, prev: aggregate([]), delta: { errorRate: null, p95: null, cost: null }, flags: [], incomplete: false };
  const prev = aggregate(prevRows);
  // Cost is compared per service-day, so a missing row (e.g. web-gateway 10-19) doesn't read as a cost jump.
  const delta = { errorRate: rel(last.errorRate, prev.errorRate), p95: rel(last.p95, prev.p95), cost: rel(last.costPerDay, prev.costPerDay) };
  const incomplete = last.days !== prev.days;
  const flags = [];
  const fromZero = prev.requests && prev.errorRate === 0 && last.errorRate >= ERROR_FLOOR;
  if ((prev.requests && delta.errorRate > THRESH.errorRate) || fromZero) flags.push('errors');
  if (prev.requests && delta.p95 > THRESH.p95) flags.push('latency');
  return { last, prev, delta, flags, incomplete };
}

export function summary(rows, q) {
  const sel = filterRows(rows, q);
  if (!sel.length) return { empty: true, anchor: null, hasPrior: false, perService: [], total: null };
  let anchor = '';
  for (const r of sel) if (r.date > anchor) anchor = r.date;
  // A 'from' that cuts into the prior week would compare against a partial week: show no comparison instead.
  const hasPrior = !q.from || q.from <= shift(anchor, -13);

  // One pass: bucket every row into (service, window). O(rows), not O(rows x services).
  const lastFrom = shift(anchor, -7), prevFrom = shift(anchor, -14);
  const total = { last: [], prev: [] };
  const by = new Map();
  for (const r of sel) {
    let g = by.get(r.service);
    if (!g) by.set(r.service, (g = { last: [], prev: [] }));
    const w = r.date > lastFrom ? 'last' : r.date > prevFrom ? 'prev' : null;
    if (w) { g[w].push(r); total[w].push(r); }
  }
  const perService = [...by].map(([service, g]) => ({ service, ...compareWindows(g.last, g.prev, hasPrior) }));
  // Flagged services first so they're never buried in a long list, then by name.
  perService.sort((a, b) => (b.flags.length > 0) - (a.flags.length > 0) || (a.service < b.service ? -1 : 1));
  return { empty: false, anchor, hasPrior, total: compareWindows(total.last, total.prev, hasPrior), perService };
}

export function timeseries(rows, q) {
  const by = new Map();
  for (const r of filterRows(rows, q)) {
    if (!by.has(r.date)) by.set(r.date, []);
    by.get(r.date).push(r);
  }
  return [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, rs]) => ({ date, ...aggregate(rs) }));
}
