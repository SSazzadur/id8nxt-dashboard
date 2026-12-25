# ID8NXT · Service Usage Dashboard

Review the latest reporting day across eight services. **Inspect** opens the
service responsible for the most errors. Compare its error rate with the
previous seven days, then use the history chart or **Daily figures** to check
whether the change persisted. **All services** restores the overview.

## Run locally

Use Bun 1.4.2 and Node.js 20.9 or newer. The first build needs network access
for the Geist font. From the project root, install dependencies once.

```sh
bun install --frozen-lockfile
```

Check that `src/data/service-usage.json` exists. If missing, create
`src/data/` and copy the supplied JSON file there. Keep it outside `public/`.
The file must contain an array of daily records. No environment file or
database is needed.

Both ID8NXT logos ship with the app. The dashboard uses
`public/id8nxt-black.svg` in light mode and `public/id8nxt-white.svg` in
dark mode. The browser tab uses `src/app/icon.svg`, which follows the
system color scheme. No external logo requests or manual setup are needed.

The dataset stays out of Git. Only use it in a trusted setting.
Anyone who can reach the app can query the reports.

```sh
bun run dev
```

Open the [overview](http://127.0.0.1:3000/) or [search detail](http://127.0.0.1:3000/?service=search).
Use the port printed by Next.js if 3000 is busy.

### Vercel

For a Git deployment without the local file, configure the server-only
`SERVICE_USAGE_JSON` variable with the full JSON array and redeploy.
It takes precedence over the file. Never use a public variable for this.
Protect the page and API before loading private records. Anyone with access
can read report values.

## Explore services

Choose a service from the sidebar, selector, error bars or performance table.
The summary and history follow the selection. The bars and performance table
keep all eight services in view for comparison. Bar lengths are relative to
the largest error count. Table trends share one error-rate scale. On narrow
screens, swipe the performance table horizontally or focus it and use the
arrow keys. Service names stay visible as you scroll. The dark
theme is the initial default and **Appearance** remembers your choice.

## Why these metrics

An operations lead has ten minutes to decide where to investigate. Requests
show how much traffic arrived, errors show how many requests failed, and the
error rate shows how often requests failed. A busy service can produce the
most errors even when its failure rate is stable.

The overview calls out both the largest error count and the largest increase
in error rate. By default, each service is compared with its own previous seven days.
A full week includes every weekday and smooths out single-day fluctuations.
The comparison flags a change worth investigating. It cannot establish a cause
or an SLA breach, and small traffic volumes can produce large rate changes.

The rate finding requires a positive change and valid comparisons for all
eight services. It names ties. If a different service has the largest rise,
select its name in the finding to inspect it.

## Filter by date

Open the date button and choose **Last 7 days**, **Last 14 days**, **All days**
or select two calendar dates and choose **Apply range**. In the default view,
Apply range stays disabled until you select a date. Selecting just the latest
date compares it with the previous day. Choose **Latest day** to return to
the seven-day baseline. **Reset dates** restores the latest-day overview and
full history while keeping the service selection. For example, open
[search for October 24–30](http://127.0.0.1:3000/?service=search&from=2026-10-24&to=2026-10-30).

Custom ranges include both endpoints. Counts are totals and error rates use
summed errors divided by summed requests. Changes use the immediately
preceding window of equal length, including for a single selected day.
The chart still shows daily rates. The latency label refers to the final day.
Incomplete ranges show observed totals and reporting coverage in place of
rankings. Missing comparison days suppress the affected comparison. A service
with complete coverage can still be compared.

Open the service selector and type part of a name to narrow the list.
Use the arrow keys and Enter to select a service, or Escape to cancel.
Choose **All services** to clear the service filter and keep the date range.

## How to read the figures

By default the latest retained date anchors every selection. Dates are UTC calendar
days. The baseline spans the seven preceding days, excluding the reporting day.

| Metric     | Reporting day                       | Change from baseline                                                    |
| ---------- | ----------------------------------- | ----------------------------------------------------------------------- |
| Requests   | Sum of requests                     | Current count minus mean daily requests                                 |
| Errors     | Sum of errors                       | Current count minus mean daily errors                                   |
| Error rate | 100 × total errors / total requests | Current rate minus the pooled seven-day rate, in percentage points (pp) |

Rates use summed counts so high-volume days carry their proportionate weight.
Changes use full precision before display rounding. Zero requests makes the
rate unavailable. Zero errors with positive traffic gives 0%.

When available, the ranking stays fleet-wide when a service is selected. Equal error counts
sort by service name. Tied leaders each show their individual share of fleet
errors. No leader appears when there are no errors. The selected service's
p95 latency is a daily observation. The dashboard does not combine percentiles.

## Data quality and limitations

Open **Data quality** for affected dates, missing observations and excluded
rows. The supplied file yields 239 of 240 expected service-days from 241 rows.

- Zod checks calendar dates, exact service identifiers, expected regions,
  nonnegative integer counts and errors no greater than requests.
- The October 12 exact repeat counts once. Different records for the same
  recognized service and day are all excluded if they conflict.
- On October 19, the recognized `payments-api` row is retained. The differently
  labeled `Payments-API` row has unconfirmed ownership. It is excluded, and
  `web-gateway` remains missing. Traffic volume alone cannot establish identity.
- Two missing latency values and one negative cost leave request and error
  counts intact. Unavailable measurements stay null. Cost is omitted from the
  dashboard because a negative amount might be a credit or a data error.
- A missing day leaves a gap. Partial fleet days are omitted from the trend.
  A partial reporting day shows observed totals with coverage and suppresses
  rankings and fleet comparisons. Each comparison requires a complete window
  for its scope. The calendar cannot detect gaps outside the first and last
  retained dates.

The catalog assumes one region per service. New services or region changes
require a catalog update. **One improvement** would be to include a stable
upstream service ID so label changes can be reconciled without guessing which
service owns a record.

## API and refresh behavior

`GET /api/service-usage` accepts the same filters as the dashboard URL.
Omit all filters for the latest fleet day and full daily history.

```sh
curl 'http://127.0.0.1:3000/api/service-usage'
curl 'http://127.0.0.1:3000/api/service-usage?service=search'
curl 'http://127.0.0.1:3000/api/service-usage?from=2026-10-24&to=2026-10-30'
curl 'http://127.0.0.1:3000/api/service-usage?service=search&from=2026-10-24&to=2026-10-30'
```

- `service` must match a catalog ID exactly. Omit it for all services.
- Supply `from` and `to` together as inclusive UTC dates in `YYYY-MM-DD` format.
  Both must fall within the retained calendar and `from` cannot follow `to`.
  Selecting the latest day explicitly compares it with yesterday and returns
  just one history point. Omitting both dates uses the seven-day baseline.
- Supply each supported parameter at most once. Unrelated parameters are ignored.

### Response

**200** returns the applied `filters`, full calendar `bounds`, reporting and
comparison `period`, active `summary` and daily `history`. The `fleet` findings,
eight service `rows` and `quality` notes retain fleet context. Each row's
`trend` aligns with the history dates and contains only percentages or nulls.
Only the active scope includes daily counts. Missing observations, partial
coverage and zero traffic are valid results. Check coverage before interpreting
totals.

**400** identifies invalid filter groups. For example, a lone `from` returns
`{"error":"Invalid filters","fields":["range"]}`. The dashboard drops only
the rejected groups (`service`, `range`, or both) from the request and shows
a warning. The original link stays intact until the operator resets or changes
the affected filter.

**500** returns a safe `error` message if the file cannot be read or used.
After a server error or timeout, **Try again** requests the current selection.
The dashboard never substitutes fleet results for a failed service request.

### Requests and caching

The initial render and API share one server-side report function. The page
loads its first report without making a request to its own server. TanStack Query reuses that response under the exact applied service and
dates. Typing in the selector and drafting dates stay local. Committing a
selection updates the URL through nuqs and fetches only an uncached view.
Back and Forward reuse cached views. Changing filters cancels obsolete
requests and hides previous figures while the new view loads.

All HTTP responses use `Cache-Control: no-store`. Successful views stay fresh
in the page's in-memory cache until eviction or reload. Each API request
reads and reconciles the configured input. **Reload after replacing the dataset**
to clear earlier views and refresh the date bounds.

## Verification

```sh
bun test
bun run lint
bun run format:check
bun run tsc --noEmit
bun run build
bun run start
```

The 45 Bun tests in `src/tests/` use invented fixtures and run without the
dataset. They cover reconciliation, pooled rates, comparison windows, ties,
missing days, zero traffic, filter validation, projected responses, HTTP
errors and invalid-link recovery. Lint, formatting, TypeScript, production
build and startup also passed.

Playwright checks covered service inspection, browser history, theme
persistence and mobile width. The API was checked across all 465 inclusive
date ranges.

## What I would change

For a larger dataset, move the source into protected storage and cache
validated reports by dataset version to avoid repeated parsing.
