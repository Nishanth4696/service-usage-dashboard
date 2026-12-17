import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { clean } from './clean.js';
import { aggregate, compare, summary } from './metrics.js';
import { validDate } from './clean.js';

const row = (o) => ({ date: '2026-10-01', service: 'a', region: 'x', requests: 100, errors: 5, p95_ms: 100, cost_usd: 10, ...o });
const types = (r) => r.issues.map((i) => i.type);

test('removes exact duplicates', () => {
  const r = clean([row({}), row({})]);
  assert.equal(r.rows.length, 1);
  assert.deepEqual(types(r), ['duplicate']);
});

test('negative cost is nulled, row kept', () => {
  const r = clean([row({ cost_usd: -5 })]);
  assert.equal(r.rows[0].cost_usd, null);
  assert.ok(types(r).includes('bad-cost'));
});

test('null p95 stays null (not 0) and is skipped in latency', () => {
  const r = clean([row({ p95_ms: null }), row({ date: '2026-10-02', p95_ms: 200 })]);
  assert.equal(r.rows[0].p95_ms, null);
  assert.equal(aggregate(r.rows).p95, 200);
});

test('name case is normalized; colliding row with different data is quarantined', () => {
  const r = clean([row({ service: 'A', requests: 999 }), row({})]);
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].requests, 100);
  assert.ok(types(r).includes('conflict'));
});

test('rows are sorted by date regardless of file order', () => {
  const r = clean([row({ date: '2026-10-02' }), row({ date: '2026-10-01' })]);
  assert.deepEqual(r.rows.map((x) => x.date), ['2026-10-01', '2026-10-02']);
});

test('errors > requests and malformed rows are dropped', () => {
  const r = clean([row({ errors: 500 }), row({ date: 'nope' }), null]);
  assert.equal(r.rows.length, 0);
});

test('error rate is sum/sum, p95 is request-weighted', () => {
  const a = aggregate([row({ requests: 100, errors: 10, p95_ms: 100 }), row({ requests: 300, errors: 0, p95_ms: 200 })]);
  assert.equal(a.errorRate, 10 / 400);
  assert.equal(a.p95, 175);
});

test('real dataset: known rough edges are caught', () => {
  const r = clean(JSON.parse(fs.readFileSync(new URL('./data/service-usage.json', import.meta.url))));
  const n = (t) => types(r).filter((x) => x === t).length;
  assert.equal(n('duplicate'), 1);
  assert.equal(n('conflict'), 1);
  assert.equal(n('bad-cost'), 1);
  assert.equal(n('null-p95'), 2);
  assert.equal(n('missing'), 1);
  assert.equal(r.services.length, 8);
});

test('a missing day does not show up as a cost drop/jump', () => {
  const days = (from, n, skip) => Array.from({ length: n }, (_, i) => `2026-10-${String(from + i).padStart(2, '0')}`).filter((d) => d !== skip);
  const rows = [...days(1, 7, '2026-10-03'), ...days(8, 7)].map((date) => row({ date }));
  const c = compare(rows, '2026-10-14');
  assert.equal(c.delta.cost, 0);
  assert.equal(c.incomplete, true);
});

const day = (n) => `2026-10-${String(n).padStart(2, '0')}`;
test('7-day windows: (anchor-7, anchor] vs (anchor-14, anchor-7], worse service flagged', () => {
  const rows = Array.from({ length: 15 }, (_, i) => row({ date: day(i + 1), errors: i + 1 >= 9 ? 20 : 5 }));
  const s = summary(rows, {});
  assert.equal(s.total.last.days, 7);   // 10-09..10-15
  assert.equal(s.total.prev.days, 7);   // 10-02..10-08 (10-01 is outside both)
  assert.equal(s.total.prev.errorRate, 0.05);
  assert.deepEqual(s.perService[0].flags, ['errors']);
});
test('a from-date inside the prior week gives no comparison and no flags', () => {
  const rows = Array.from({ length: 15 }, (_, i) => row({ date: day(i + 1), errors: i + 1 >= 9 ? 20 : 5 }));
  const s = summary(rows, { from: day(5) });
  assert.equal(s.total.delta.errorRate, null);
  assert.deepEqual(s.perService[0].flags, []);
});
test('impossible calendar dates are rejected', () => {
  assert.equal(validDate('2026-02-31'), false);
  assert.equal(validDate('2026-02-28'), true);
});

test('big input: one-pass summary matches per-service compare, flagged services come first', () => {
  const rows = [];
  for (let d = 1; d <= 28; d++) for (let s = 0; s < 300; s++) {
    rows.push(row({ date: `2026-02-${String(d).padStart(2, '0')}`, service: 'svc-' + String(s).padStart(3, '0'), errors: s === 250 && d > 21 ? 50 : 5 }));
  }
  const { rows: clean_ } = clean(rows);
  const t = performance.now();
  const s = summary(clean_, {});
  assert.ok(performance.now() - t < 1000, 'summary of 8,400 rows x 300 services should be well under a second');
  assert.equal(s.perService.length, 300);
  assert.equal(s.perService[0].service, 'svc-250');           // the only worsening one, listed first
  assert.deepEqual(s.perService[0].flags, ['errors']);
  const ref = compare(clean_.filter((r) => r.service === 'svc-007'), s.anchor);
  assert.deepEqual(s.perService.find((x) => x.service === 'svc-007').last, ref.last);
});

test('a service going from 0 errors to some is flagged; all-invalid cost is null, not $0', () => {
  const rows = Array.from({ length: 14 }, (_, i) => row({ date: day(i + 1), errors: i + 1 > 7 ? 5 : 0, cost_usd: -1 }));
  const s = summary(clean(rows).rows, {});
  assert.deepEqual(s.perService[0].flags, ['errors']);
  assert.equal(s.total.last.cost, null);
});

test('a mistyped year does not explode into millions of missing-day issues; non-array input is reported', () => {
  const r = clean([row({ date: '2026-02-01' }), row({ date: '2206-02-01' })]);
  assert.ok(r.issues.length < 5);
  assert.ok(types(r).includes('range'));
  assert.deepEqual(types(clean({})), ['dropped']);
});

test('summary says whether a prior week exists, independent of error counts', () => {
  const rows = Array.from({ length: 14 }, (_, i) => row({ date: day(i + 1), errors: 0 }));
  assert.equal(summary(rows, {}).hasPrior, true);
  assert.equal(summary(rows, { from: day(10) }).hasPrior, false);
});
