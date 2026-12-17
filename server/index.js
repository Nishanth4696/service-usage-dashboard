import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clean, validDate } from './clean.js';
import { summary, timeseries } from './metrics.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.DATA_FILE || path.join(here, 'data/service-usage.json');

// Load + clean once at startup. A missing or broken file should stop the server with a clear message, not a stack trace.
// ponytail: whole file in memory (fine to a few hundred MB); stream-parse or move to a DB past that.
let data;
try {
  data = clean(JSON.parse(fs.readFileSync(file, 'utf8')));
} catch (e) {
  console.error(`Could not load data from ${file}: ${e.message}`);
  process.exit(1);
}
const { rows, services, issues } = data;
const serviceSet = new Set(services);
const range = { min: rows[0]?.date ?? null, max: rows.at(-1)?.date ?? null };
console.log(`Loaded ${rows.length} rows, ${services.length} services, ${issues.length} data issues`);

// Data never changes while running, so each distinct query is computed once and served from memory after that.
const cache = new Map();
const MAX_CACHE = 500;
const cached = (name, fn) => (req, res) => {
  const key = name + '|' + req.q.service + '|' + req.q.from + '|' + req.q.to;
  let body = cache.get(key);
  if (body === undefined) {
    body = JSON.stringify(fn(rows, req.q));
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value); // drop oldest
    cache.set(key, body);
  }
  res.type('json').send(body);
};

// Issues can run to thousands on a messy file: send counts per type plus the first ones, not everything.
const MAX_ISSUES = 200;
const issueCounts = {};
for (const i of issues) issueCounts[i.type] = (issueCounts[i.type] || 0) + 1;
const issuesBody = JSON.stringify({
  total: issues.length,
  counts: issueCounts,
  items: issues.slice(0, MAX_ISSUES).map(({ type, message }) => ({ type, message })),
});

const app = express();

// Validate query params at the boundary; bad input -> 400, never a crash.
function parse(req, res, next) {
  const { service, from, to } = req.query;
  if ([service, from, to].some((v) => v !== undefined && typeof v !== 'string')) return res.status(400).json({ error: 'Each parameter may be given once' });
  const isDate = (d) => d === undefined || d === '' || validDate(d);
  if (service && !serviceSet.has(service)) return res.status(400).json({ error: `Unknown service "${service}"` });
  if (!isDate(from) || !isDate(to)) return res.status(400).json({ error: 'from/to must be real dates, YYYY-MM-DD' });
  if (from && to && from > to) return res.status(400).json({ error: '"from" is after "to"' });
  req.q = { service: service || undefined, from: from || undefined, to: to || undefined };
  next();
}

app.get('/api/meta', (_req, res) => res.json({ services, range }));
app.get('/api/summary', parse, cached('summary', summary));
app.get('/api/timeseries', parse, cached('timeseries', timeseries));
app.get('/api/issues', (_req, res) => res.type('json').send(issuesBody));

const dist = path.join(here, '../client/dist');
if (fs.existsSync(dist)) app.use(express.static(dist));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
// Anything unexpected: log it, answer with JSON so the page can show it, keep the server up.
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`Dashboard on http://localhost:${port}`));
