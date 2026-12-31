# k6 performance tests

[![perf](https://github.com/seifeldineadel/k6-performance-tests/actions/workflows/perf.yml/badge.svg)](https://github.com/seifeldineadel/k6-performance-tests/actions/workflows/perf.yml)

Smoke, load, stress and spike tests written in [k6](https://k6.io) for a small shop API. Each endpoint has its own latency budget (SLO), traffic follows a realistic browse-then-buy mix, and every run leaves a Markdown summary that CI posts to the job page. A breached threshold fails the build.

The system under test, **QuickCart**, lives in [`app/`](app/). The runner script starts it on a free port, so everything works offline.

- [How it fits together](#how-it-fits-together)
- [Run it](#run-it)
- [Scenarios](#scenarios)
- [Latency budgets](#latency-budgets)
- [Sample results](#sample-results-local-run-20-dec-2026)
- [The app under test](#the-app-under-test)
- [Settings](#settings)
- [Add a scenario](#add-a-scenario)
- [Troubleshooting](#troubleshooting)
- [Limits](#limits)

## How it fits together

```mermaid
flowchart LR
  S[scenarios] --> J[lib/journeys: browse, search, buy]
  S --> C[lib/config: latency budgets]
  J --> A[lib/api: tagged requests] --> Q[QuickCart]
  C --> G{Budget broken?}
  A --> G
  G -- yes --> F[k6 exits 99, build fails]
  G --> R[lib/summary: Markdown and JSON]
```

## Run it

```bash
brew install k6                                 # or see k6.io/docs/get-started/installation
./scripts/run-local.sh smoke                    # 1 user, 30 s
TARGET_VUS=50 HOLD=1m ./scripts/run-local.sh load
PEAK_RATE=200 ./scripts/run-local.sh stress
BASE_VUS=10 ./scripts/run-local.sh spike
LATENCY_MS=250 ./scripts/run-local.sh load      # simulate a slow backend and watch the gates fail
```

Against a real environment: `k6 run -e BASE_URL=https://staging.example.com scenarios/load.js`

## Scenarios

| Scenario | Question it answers | Executor | Shape |
|---|---|---|---|
| [smoke](scenarios/smoke.js) | Do the scripts and environment work at all? | 1 VU | 30 s, every PR |
| [load](scenarios/load.js) | Do we meet our SLOs at expected peak? | `ramping-vus` | 0 → 50 users, hold, ramp down; nightly |
| [stress](scenarios/stress.js) | Where does it break? | `ramping-arrival-rate` | 25 % → 100 % of peak rate in steps; aborts at 5 % errors |
| [spike](scenarios/spike.js) | Does it survive a flash sale and recover? | `ramping-vus` | 10× jump in 5 s, hold, drop, watch recovery |

## How the tests are built

- **Per-endpoint SLOs.** Every request is tagged (`name: create_order`), and thresholds are set per tag in [`lib/config.js`](lib/config.js). A slow checkout can't hide behind fast catalogue reads, and URLs with ids don't create thousands of metric series.
- **Realistic traffic.** [`lib/journeys.js`](lib/journeys.js): every visitor browses, about 40 % search, about 20 % log in and buy. Random think time stops the test from becoming an unrealistic tight loop.
- **Business-aware checks.** A `409 out of stock` is a valid outcome under load, so it is declared an expected status rather than counted as an error. Custom metrics track `orders_created` and end-to-end `checkout_journey_duration`.
- **Open vs closed model.** Load and spike tests use virtual users (closed model). The stress test uses an arrival rate (open model), so new requests keep arriving even when the server slows down, as real traffic does.
- **Readable output.** [`lib/summary.js`](lib/summary.js) writes `results/<scenario>.md` and `.json`. CI appends the Markdown to the job summary and keeps the JSON as an artifact for trend comparison.

## Sample results (local run, 20 Dec 2026)

**Load test:** 30 virtual users, 30 s hold, all thresholds passed.

| Endpoint | median ms | p95 ms | p99 ms |
|---|---|---|---|
| create_order | 0.3 | 0.5 | 1.3 |
| get_order | 0.2 | 0.3 | 1.3 |
| get_product | 0.3 | 0.6 | 2.4 |
| list_products | 0.3 | 0.6 | 1.4 |
| login | 0.4 | 1.1 | 3.0 |

2,077 requests, 0 % errors, 130 orders.

**Same test with `LATENCY_MS=250`** (every request delayed 250 ms): the read endpoints broke their 200 ms p95 budget and k6 exited with code 99, failing the build. `login` and `create_order` have looser budgets (300 and 400 ms), so they passed. This is the point of per-endpoint thresholds.

## CI ([`.github/workflows/perf.yml`](.github/workflows/perf.yml))

- Smoke on every pull request.
- Load nightly on weekdays.
- Any scenario on demand from the Actions tab.
- Results go to the job summary and are kept as artifacts for 30 days.

## The app under test

QuickCart is a small shop with an in-memory store and no dependencies. It is included in the repo, so nothing external is needed.

| Method | Path | What it does |
|---|---|---|
| GET | `/health` | Says the app is ready |
| POST | `/api/login` | Returns a session token |
| GET | `/api/products` | Lists or searches products |
| GET | `/api/products/:id` | One product |
| POST | `/api/orders` | Places an order (needs a session) |
| GET | `/api/orders/:id` | One of your own orders |
| POST | `/api/test/reset` | Resets the data. Only on when `ALLOW_RESET=1` |

The demo accounts and passwords in the code belong to this app only.

## Latency budgets

| Request | 95% of requests under |
|---|---|
| `list_products` | 200 ms (and 99% under 400 ms) |
| `get_product` | 200 ms |
| `get_order` | 200 ms |
| `login` | 300 ms |
| `create_order` | 400 ms |
| Whole checkout journey | 1,500 ms |

Fewer than 1% of requests may fail, and more than 99% of checks must pass. The numbers are in [`lib/config.js`](lib/config.js). They are examples. Set yours from what your users need.

## Settings

| Variable | Use |
|---|---|
| `TARGET_VUS`, `HOLD` | Users and hold time for the load test |
| `PEAK_RATE` | Top request rate for the stress test |
| `BASE_VUS` | Normal users for the spike test |
| `LATENCY_MS` | Slows the demo app down on purpose |
| `STOCK_SCALE` | Multiplies the demo app's stock, so long runs do not sell out |
| `PORT` | Fixed port for the demo app. A free one is picked by default |
| `QC_PASSWORD` | Password of the test accounts on your own environment |

You need k6 and Node.js 22 or later.

## Add a scenario

1. Copy the closest file in `scenarios/` and change its `options`.
2. Reuse the journeys in `lib/journeys.js`, so the traffic stays realistic.
3. Give every new request a `name` tag and a budget in `lib/config.js`.
4. Add its name to the `options` list in `.github/workflows/perf.yml`.

## Troubleshooting

| Problem | Meaning |
|---|---|
| k6 exits with code 99 | A budget was broken. The summary shows which one |
| "Set BASE_URL" | You called k6 directly. Use `scripts/run-local.sh` or pass `-e BASE_URL=...` |
| Many 409 responses | Products sold out. Raise `STOCK_SCALE` |

## Limits

- k6 and the app run on the same machine, so the sample results show that the tests work, not how fast a real shop is.
- Shared CI machines vary. Treat nightly numbers as a trend.
- Only run stress and spike tests against systems you are allowed to load.

---

Built by Seif Adel, QA automation and AI engineer in Dubai.

Other projects: [test failure triage](https://github.com/seifeldineadel/failure-triage) · [release gate for AI agents](https://github.com/seifeldineadel/agent-release-gate) · [cash-on-delivery reconciliation](https://github.com/seifeldineadel/cod-reconciler) · [agent with human approval](https://github.com/seifeldineadel/fde-agent-example) · [Wakeel](https://github.com/seifeldineadel/wakeel-showcase) · [Mirsal](https://github.com/seifeldineadel/mirsal-showcase) · [Playwright framework](https://github.com/seifeldineadel/playwright-ts-qa-framework) · [Pact contract tests](https://github.com/seifeldineadel/pact-contract-tests) · [Go API tests](https://github.com/seifeldineadel/go-api-tests)
