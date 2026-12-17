# Service usage dashboard

React (Vite) + Node (Express), plain JavaScript. Thirty days of usage for eight services, built for an ops lead's morning check.

## Run

```
npm install
npm start        # builds the client, serves UI + API on http://localhost:3001
npm test         # node:test, no framework
```

Dev with hot reload: `npm run dev:server` and `npm run dev:client` in two terminals (Vite proxies `/api`).

## What the page shows

- **Three numbers** (last 7 days vs the 7 before): error rate, p95 latency, cost (plus $ per 1k requests).
- **Needs attention** banner: a service is flagged when error rate is up >50% or p95 up >25% week over week. Today that is `search` (errors 0.84% → 2.70%, p95 336 → 1,105 ms). If a `from` date cuts into the prior week, no comparison is shown rather than a misleading one.
- Filter by service, optional date range, daily trend, per-service table.
- Windows are anchored on the newest date in the data, not on today's date.

## Rough edges in the data and what I did

| Problem | Handling |
|---|---|
| Exact duplicate `payments-api` row on 10-12 | Deduped on (date, service) |
| `search` 10-09 cost is -130.28 | Excluded from cost totals and flagged; not sign-flipped, since I can't know the true value |
| `p95_ms` null (media-resize 10-05, auth-api 10-15) | Treated as missing, not 0; row still counts for volume/cost |
| `Payments-API` on 10-19 has web-gateway-sized numbers; web-gateway missing that day | Case is normalized, but the row collides with the real payments-api row, so it is excluded and reported with a hint |
| A ledger row for 10-25 sits out of order in the file | Everything is sorted by date after loading |
| Weekends have ~40% less traffic | Compare 7-day windows, not adjacent days; weekends are shaded in the chart |
| web-gateway has no row on 10-19 (see above), so its prior week has 6 days | Cost change is compared per day, not as a weekly total (raw totals showed a fake +23%); marked with `*` |

All of these are listed in the page under "Data quality" (`GET /api/issues`). A service that goes from 0% errors to 0.1% or more is also flagged, since a % change from zero is undefined. The coverage check also reports any missing service/day.

## Metric rules

- Error rate = sum(errors) / sum(requests), never an average of daily rates.
- p95 can't be aggregated exactly from daily p95s; the page uses a request-weighted average and labels it "approx.".

## API

`GET /api/meta`, `/api/summary`, `/api/timeseries` (both take `service`, `from`, `to`), `/api/issues`. Bad params return 400.

## Scaling

Measured on a generated file of 365,000 rows (1,000 services × 1 year, 40 MB):

| Step | Before | After |
|---|---|---|
| Load + clean (once at startup) | 1.9 s | 1.4 s |
| `/api/summary`, all services | 9.6 s | 60 ms first time, ~2 ms cached |
| `/api/summary?service=…` | 13 ms | 8 ms |

- Summary buckets rows by service and week in one pass (it used to rescan every row once per service).
- Responses are cached per query (the data can't change while the server runs).
- `/api/issues` returns counts per type and the first 200 messages, not all of them.
- The page lists 25 services at a time with "Show more", flagged ones first. The chart drops its dots past 90 days. The service dropdown has type-ahead.
- Requests time out after 15 s, and a newer filter cancels the old request.
- Point the server at another file with `DATA_FILE=path/to/file.json npm start`. A missing or broken file exits with a one-line error.
- Ceiling: the whole file is held in memory. Past a few hundred MB, stream-parse it or move it into a database.

## What I'd change with more time

Aggregate p95 from raw latency samples (or histograms) instead of approximating from daily p95s, and ask the data owner what the true values are for the negative-cost and mislabeled rows instead of excluding them.
