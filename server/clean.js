// Turns raw rows into trustworthy rows + a report of everything we changed or couldn't trust.
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Round-trip check: Date.parse happily rolls 2026-02-31 over to March 3.
const seen = new Map(); // a big file repeats the same few hundred dates: check each once
export const validDate = (d) => {
  if (typeof d !== 'string' || !DATE_RE.test(d)) return false;
  let ok = seen.get(d);
  if (ok === undefined) { ok = new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d; if (seen.size < 1e5) seen.set(d, ok); }
  return ok;
};
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const same = (a, b) => ['requests', 'errors', 'p95_ms', 'cost_usd'].every((k) => a[k] === b[k]);

export function clean(raw) {
  const issues = [];
  const note = (type, message, row) => issues.push({ type, message, row });

  // 1. Validate + normalize names ("Payments-API " -> "payments-api")
  const valid = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    if (!r || !validDate(r.date) || typeof r.service !== 'string' || !r.service.trim() ||
        !isNum(r.requests) || r.requests < 0 || !isNum(r.errors) || r.errors < 0) {
      note('dropped', 'Malformed row (bad date/service/requests/errors)', r);
    } else if (r.errors > r.requests) {
      note('dropped', 'errors > requests, cannot be right', r);
    } else {
      valid.push({
        date: r.date,
        service: r.service.trim().toLowerCase(),
        rawService: r.service,
        region: r.region ?? null,
        requests: r.requests,
        errors: r.errors,
        p95_ms: r.p95_ms,
        cost_usd: r.cost_usd,
      });
    }
  }

  // 2. Duplicates / key collisions on (date, service)
  // One Map lookup per row (no per-key arrays: a big file has one row per key almost always).
  const byKey = new Map();
  const extra = []; // rows that hit an existing key, resolved after the canonical row is known
  for (const r of valid) {
    const k = r.date + '|' + r.service;
    const cur = byKey.get(k);
    if (!cur) byKey.set(k, r);
    else if (r.rawService === r.service && cur.rawService !== cur.service) { byKey.set(k, r); extra.push(cur); } // prefer canonical spelling
    else extra.push(r);
  }
  const quarantinedByDate = new Map();
  for (const r of extra) {
    const keep = byKey.get(r.date + '|' + r.service);
    if (same(r, keep)) {
      note('duplicate', `Exact duplicate of ${keep.service} on ${keep.date}, removed`, r);
    } else {
      quarantinedByDate.set(r.date, r);
      note('conflict', `"${r.rawService}" on ${r.date} collides with ${keep.service} but has different numbers, excluded`, r);
    }
  }
  const rows = [...byKey.values()];

  // 3. Per-row repairs
  for (const r of rows) {
    if (r.p95_ms == null || !isNum(r.p95_ms)) {
      if (r.p95_ms != null) note('bad-p95', `Non-numeric p95 for ${r.service} on ${r.date}, treated as missing`, r);
      else note('null-p95', `p95 missing for ${r.service} on ${r.date}; excluded from latency, kept for volume`, r);
      r.p95_ms = null;
    }
    if (!isNum(r.cost_usd) || r.cost_usd < 0) {
      note('bad-cost', `Cost ${r.cost_usd} for ${r.service} on ${r.date} is invalid; excluded from cost totals (not sign-flipped)`, r);
      r.cost_usd = null;
    }
  }

  // 4. Deterministic order (file order is not trustworthy)
  // Plain < compare: localeCompare is ~10x slower and dates/ids don't need locale rules.
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  rows.sort((a, b) => cmp(a.date, b.date) || cmp(a.service, b.service));

  // 5. Coverage: every service should have a row on every day in range
  const services = [...new Set(rows.map((r) => r.service))].sort();
  if (rows.length) {
    for (let t = Date.parse(rows[0].date + 'T00:00:00Z'); t <= Date.parse(rows.at(-1).date + 'T00:00:00Z'); t += 864e5) {
      const d = new Date(t).toISOString().slice(0, 10);
      const missing = services.filter((s) => !byKey.has(d + '|' + s));
      for (const s of missing) {
        const q = quarantinedByDate.get(d);
        const hint = q && missing.length === 1 ? ` (excluded "${q.rawService}" row on that day looks like it belongs to ${s})` : '';
        note('missing', `No row for ${s} on ${d}${hint}`, { date: d, service: s });
      }
    }
  }

  return { rows, services, issues };
}
