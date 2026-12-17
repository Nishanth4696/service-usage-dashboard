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
