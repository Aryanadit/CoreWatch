# System Monitor Dashboard: Project Guide

Verified against the source tree and Git history on **2026-12-25**. The code is authoritative where older README, map, or test-report wording differs.

## 1. Summary

- This project collects system resource readings and displays them in a browser dashboard.
- It is intended for a developer or operator monitoring the machine where the backend runs; that audience is inferred from the project structure and UI.
- A Node child process samples CPU, memory, disk, and network latency on a five-second default interval.
- Express serves metrics, history, logs, alert settings, system information, and Swagger docs.
- SQLite stores metric history, alert settings/state, and event logs.
- The React dashboard refreshes from the API every five seconds and shows cards, a chart, system details, alerts, and logs.
- Docker Compose, a GitHub Actions workflow, and an OpenAPI/Swagger interface are included.
- The documented local run and core automated checks work; Docker runtime and remote CI have not been verified here.

## 2. Tech stack

| Technology | Where it is used | Why it is here |
|---|---|---|
| JavaScript, Node.js 22 | Frontend tooling and backend processes | Runs the Vite tooling, Express API, and collector child process. The Dockerfiles use the Node 22 image line. |
| React 19 | `src/` | Builds the dashboard from stateful components. |
| Vite 8 | `vite.config.js`, root `package.json` | Local development server, `/api` proxy, and production bundle/preview. |
| Recharts 3 | `src/components/PerformanceChart.jsx` | Draws CPU, memory, disk, and latency history lines. |
| CSS | `src/App.css`, `src/index.css` | Dashboard appearance, dark theme, and responsive breakpoints. |
| Express 5 | `server/src/app.js`, `server/server.js` | Defines JSON API routes and middleware. |
| `systeminformation` | `server/server.js`, `server/collector-worker.js` | Reads CPU load, memory, disk usage, operating system, and hardware fields. |
| `child_process.fork` | `server/server.js` | Runs metric collection in a separate Node process from HTTP request handling. |
| `ping` child command | `server/collector-worker.js` | Attempts a latency sample against `8.8.8.8`; errors or unrecognized output become `null`. |
| SQLite via `better-sqlite3` | `server/src/store.js` | Persists history, alert configuration/state, and logs in a local database. WAL mode is enabled for the API and collector connections. |
| `swagger-ui-express` and OpenAPI 3.0 JSON | `server/src/app.js`, `server/openapi.json` | Serves interactive API docs and the machine-readable contract. |
| Docker Compose, Nginx | `docker-compose.yml`, `Dockerfile`, `server/Dockerfile`, `deploy/nginx.conf` | Defines a web container, API container, persistent database volume, and `/api` reverse proxy. Container operation has not been run in this environment. |
| GitHub Actions | `.github/workflows/ci.yml` | Defines install, test, lint, and build steps for pushes and pull requests. It has not been run on GitHub. |

## 3. Architecture and folder map

```mermaid
flowchart LR
  Browser[React dashboard] -->|HTTP JSON, every 5 seconds| API[Express API]
  API -->|read metrics, settings, logs| DB[(SQLite, WAL)]
  API -->|fork on startup| Worker[Collector child process]
  Worker -->|systeminformation + ping| Host[Machine visible to backend]
  Worker -->|insert sample + alert events| DB
  Vite[Vite dev proxy / Nginx in Compose] -->|/api proxy| API
```

| Path | Responsibility |
|---|---|
| `src/App.jsx` | Dashboard state, five-second fetch cycle, global API error state, alert save, clear-log confirmation, and health-score calculation. |
| `src/components/` | Header, metric cards, chart, host information, alert form, and log controls. |
| `src/App.css`, `src/index.css` | Dashboard and global styles. |
| `server/server.js` | Opens the database, constructs the API, starts listening, forks the collector, and handles shutdown signals. |
| `server/collector-worker.js` | Gathers readings and starts the scheduled collector. |
| `server/src/collector.js` | Validates readings and schedules immediate plus periodic collection. |
| `server/src/store.js` | Creates SQLite tables and contains SQL persistence/query and alert-transition logic. |
| `server/src/app.js` | HTTP routes, validation, Swagger mounting, and JSON error middleware. |
| `server/openapi.json` | API description consumed by Swagger UI. |
| `server/test/api.test.js` | Node built-in test suite. |
| `Dockerfile`, `server/Dockerfile`, `docker-compose.yml`, `deploy/nginx.conf` | Container build and routing definitions. |
| `.github/workflows/ci.yml` | CI job definition. |
| `README.md` | User-facing setup and feature overview. |
| `PROJECT_MAP.md`, `TEST_REPORT.md` | Short file map and dated validation record. |

The child collector is a separate process, but it runs on the same host as the API. In Docker Compose, it runs in the API container, so `systeminformation` sees what that container can access; host-level readings vary with the Docker host and mounts.

## 4. Features and code paths

Statuses below describe the repository and checks available on 2026-12-25, not production availability.

| Feature and status | User flow and code path |
|---|---|
| **Working and tested — scheduled metrics and persistent history** | API startup in `server/server.js` forks `server/collector-worker.js`. The worker calls `collectMetrics()`, then `createCollector().collectOnce()` validates and calls `store.saveMetrics()` in `server/src/collector.js` and `server/src/store.js`. `GET /api/metrics` returns the latest row; `GET /api/history` returns rows in chronological order. Tests verify API shape and persistence after reopening SQLite. |
| **Working and tested — alert thresholds and events** | Dashboard form `AlertSettings.jsx` submits `PUT /api/alerts` from `App.jsx`. `validThresholds()` in `server/src/app.js` checks the three resource groups. `setThresholds()` persists them. The next sample runs `evaluateAlerts()` in `server/src/store.js`; it logs warning/critical transitions and recovery transitions, avoiding a duplicate event while the same state continues. API and evaluator tests cover saves and transitions. |
| **Working and tested — logs** | The collector writes network outage/recovery and resource alert events. `GET /api/logs` only selects existing rows. `LogViewer.jsx` filters the fetched log list locally by level and text. The clear button in `App.jsx` asks for browser confirmation, then calls `DELETE /api/logs`. Tests cover read-only GET, API filters, and deletion; browser testing covered filter/search and cancellation of the confirmation dialog. |
| **Working and tested — system information** | `getSystemInfo()` in `server/server.js` calls `systeminformation`; `GET /api/system` responds; `SystemInfo.jsx` displays the returned fields. A fixture-based test verifies response and error handling; live smoke checks received host data. |
| **Working and tested — dashboard and API status** | `App.jsx` loads metrics, logs, system details, history, and thresholds with `Promise.all`. It polls every five seconds. `Header.jsx`, metric cards, chart, and panel components render the result. Browser check saw online status and data; mobile layout was checked at 390 px. Offline/loading code exists, but browser failure-state behavior was not exercised end to end. |
| **Working and tested — API docs** | `server/openapi.json` is returned by `/api/openapi.json` and mounted by Swagger UI at `/api/docs/`. Tests parse/check the spec endpoint and receive the Swagger HTML route. |
| **Implemented, untested — Docker Compose runtime** | Compose builds an Nginx frontend and Node API, uses an API health check, and mounts `monitor-data`. YAML/config validation passed, but no image build or container start occurred because Docker daemon was unavailable. |
| **Implemented, untested — GitHub Actions execution** | `.github/workflows/ci.yml` runs install, tests, lint, and build on push/PR. YAML parsed locally; GitHub has not run the workflow. |
| **Not found — WebSocket updates** | The app uses HTTP polling, not WebSockets. No WebSocket dependency, route, or client appears in the project. |

## 5. Data model and API endpoints

### SQLite schema

Created by `createStore()` in `server/src/store.js`. `CREATE TABLE IF NOT EXISTS` makes startup idempotent for these tables.

| Table | Fields and purpose |
|---|---|
| `metric_history` | `id`, ISO `timestamp`, numeric `cpu`, `memory`, `disk`, nullable `latency`. Each successful collection inserts one row. There is no retention/cleanup job. |
| `logs` | `id`, ISO `time`, `level` constrained to `INFO`, `WARNING`, `CRITICAL`, or `ERROR`, and `message`. |
| `settings` | String `key` and JSON text `value`. The `thresholds` key stores CPU, memory, and disk warning/critical values. Defaults are CPU 70/90, memory 75/90, disk 80/95. |
| `alert_state` | Metric name primary key plus state level. Used to log transitions instead of writing the same CPU/memory/disk or network event every sample. |

The sample insert and alert evaluation run inside a SQLite transaction in `saveMetrics()`. The API and child process each create a database connection to the same path. `DATABASE_PATH` overrides the default `server/system-monitor.db` path. SQLite WAL mode is enabled.

### HTTP API

Routes are in `server/src/app.js`. Normal development uses Vite’s proxy. Docker uses Nginx. Both forward `/api` to the API server.

| Method/path | Behavior and validation |
|---|---|
| `GET /api/health` | Returns `200` and online status. This is a process check, not a collector-readiness check. |
| `GET /api/metrics` | Latest saved sample. Returns `503 METRICS_UNAVAILABLE` before a first successful sample. |
| `GET /api/history?limit=100` | Chronological samples. Integer `limit` is 1–1000; invalid values return `400 INVALID_LIMIT`. |
| `GET /api/logs?level=WARNING&search=CPU&limit=100` | Read-only log query. Level is one of four log levels; search is at most 200 characters; limit is 1–500. Validation errors return structured `400` JSON. |
| `DELETE /api/logs` | Deletes all current log rows and returns `{ status, deleted }`. Alert state and metric history are not deleted. |
| `GET /api/alerts` | Returns current threshold object. |
| `PUT /api/alerts` | Requires exactly `cpu`, `memory`, and `disk`; each has numeric `warning` and `critical` from 0–100, with warning less than critical. Invalid data returns `400 INVALID_THRESHOLDS`. |
| `GET /api/system` | Host/hardware details from `systeminformation`; collection failure returns structured `500 INTERNAL_ERROR`. |
| `GET /api/openapi.json` | OpenAPI 3.0.3 document. |
| `GET /api/docs/` | Interactive Swagger UI. |

Shared error shape is `{ "error": { "code": "...", "message": "..." } }`. Unknown routes return `404 NOT_FOUND`; malformed JSON returns `400 INVALID_JSON`.

## 6. Authentication, security, and errors

- **Authentication/authorization: Not found.** No user accounts, sessions, tokens, roles, or permission checks exist.
- Express CORS uses `cors()` with its default permissive origin behavior (`server/src/app.js`). JSON request bodies are limited to 16 KB.
- API validation checks query values and threshold payloads before use. SQLite operations use prepared statements and bound parameters in `server/src/store.js`.
- Error responses avoid returning exception internals; server-side errors are logged through the configured logger.
- The API has no rate limiting, TLS configuration, user-level access control, or audit identity. The API process listens on the default Node host binding. Do not expose this version to an untrusted network without adding access controls and reviewing CORS/bind settings.
- Compose publishes the web port `5173`; the API is only exposed to the Compose network. This still does not add authentication to the dashboard.
- The ping target is fixed to `8.8.8.8`. A failed ping is represented as a valid missing reading (`null`), not an API failure.

## 7. Hardest engineering problems

The “why” statements below are **inferences** from the implementation and tests; no design notes in Git establish the original author’s reasoning.

1. **Separating collection from reads.** Before the current design, a log GET generated log rows as a side effect. The current worker process samples on a timer and stores rows; `GET /api/logs` is a SELECT-only code path. This makes repeated reads stable and avoids tying data collection to dashboard requests. A worker thread or an external queue could also separate work, but a child process is simpler for this single-machine app. Tradeoff: both processes must coordinate through SQLite and share lifecycle/configuration.
2. **Keeping sample, alert state, and events consistent.** The store wraps sample insertion and alert evaluation in a transaction. `alert_state` records the previous severity so alerts are written on state changes, not every sample. This trades a small state table and transition logic for persistent, non-repeating event history.
3. **Handling unavailable network latency.** Ping failure returns `null`; an offline/recovery state change writes one event. This keeps CPU/memory/disk samples useful when external connectivity is absent. Tradeoff: `null` means unavailable and the UI can only show “OFFLINE”; it does not distinguish DNS, routing, blocked ICMP, or command failure.
4. **Sharing one API path in dev, preview, and Compose.** Frontend code calls relative `/api` URLs. Vite server and preview proxy that prefix in local modes; Nginx forwards it in Compose. This avoids hardcoding browser API origins. Tradeoff: a deployment outside these configurations must provide its own `/api` reverse proxy.
5. **API tests without mutating the normal database.** Tests create in-memory databases, and the persistence test uses a temporary file removed in `finally`. This allows schema/API checks without clearing the runtime database. The test HTTP server binds an ephemeral loopback port, so this environment required loopback permission to run the suite.

## 8. Testing

### Latest verified results

On 2026-12-25, safe checks were rerun:

- `npm test`: **12 passed, 0 failed**.
- `npm run lint`: passed.
- `npm run build`: passed, with a bundle-size advisory noted below.
- `npm ls --depth=0` and `npm --prefix server ls --depth=0`: declared packages resolved.
- `git diff --check`: passed.

The 12 Node tests in `server/test/api.test.js` cover history/latest sample, empty collector state, read-only logs/filtering, reopen persistence, health/system/delete, Swagger routes, alert transitions, network transitions, invalid collector data, request validation, system failure/unknown route, and malformed JSON.

The separate `TEST_REPORT.md` records prior live integration and browser checks. They included a temp-database API/Vite smoke check, production-preview proxy check, and a 390 px browser layout/filter/search/confirmation check. A current rerun did not start production services. The earlier container/config validation found valid Compose YAML but no available Docker daemon.

On 2026-12-25, a fresh development-mode smoke check started the API and Vite against a new temporary SQLite file. Through Vite’s proxy it got HTTP 200 for the page, health, metrics, history, system information, Swagger UI, and OpenAPI JSON; two consecutive log reads returned the same count; an invalid history limit returned HTTP 400. The temporary database and its WAL files were removed. This checks local startup and routing, not Docker deployment.

### Coverage gaps and reproduction

- No React component test runner or browser test automation is configured. The browser flow was manually checked once; offline-state behavior, successful threshold save in the UI, and confirmed log deletion in the UI are not covered by automated frontend tests.
- No stress, long-duration, data-retention, multi-user, or network-failure-in-container test is present.
- Docker image build/runtime and GitHub Actions execution remain unverified.
- Reproduce safe local checks from the repository root: `npm test`, `npm run lint`, `npm run build`.
- To manually run the app, use two terminals: `npm run server`; then `npm run dev`. These start services and write normal app data to the configured database, so they are not part of the safe automated test commands above.

## 9. Performance and numbers

| Value | Type/evidence | Meaning |
|---|---|---|
| 5,000 ms collection default | Configured default in `server/collector-worker.js` (`COLLECT_INTERVAL_MS || 5000`) | Collection cadence; not a measured timing guarantee. |
| 5,000 ms UI polling interval | Configured in `src/App.jsx` | Dashboard fetch cadence; not a measured response time. |
| 30 chart points | `GET /api/history?limit=30` in `src/App.jsx` | Visible history window. With regular samples this represents roughly 150 seconds, an estimate based on the two five-second defaults. |
| 100 logs per dashboard fetch | `src/App.jsx` | The UI filter/search only sees the fetched 100 rows. API limit supports at most 500 per request. |
| 551.95 kB JavaScript; 164.59 kB gzip | Measured output from the 2026-12-25 `npm run build` | Vite’s output exceeded its 500 kB advisory threshold. Build still passed. |
| 12 tests | Measured output from `npm test` on 2026-12-25 | All passed; this is a test count, not code coverage. |

**Not measured:** request latency, throughput, CPU cost, memory footprint, database growth rate, alert delivery delay under load, or concurrent-user capacity. To measure them, add a reproducible load script against a disposable database, record baseline hardware and app versions, and run both normal and degraded network cases. Do not present five-second configuration values as observed latency or capacity.

The “System Health” number is a heuristic, not a measured service-level score: `round(100 - CPU*0.2 - memory*0.3 - disk*0.2 - latency*0.3)`, clamped to 0–100. Missing latency is substituted with 100. Labels are HEALTHY at 80+, WARNING at 60–79, otherwise CRITICAL. Source: `src/App.jsx`.

## 10. Setup, run, and deploy

### Local development

```bash
npm ci
npm --prefix server ci
npm run server
```

In a second terminal, from the repository root:

```bash
npm run dev
```

Open `http://localhost:5173`. API defaults to `http://localhost:5001`. Set `PORT`, `DATABASE_PATH`, or `COLLECT_INTERVAL_MS` in the API environment to override the corresponding backend defaults. Swagger UI is at `http://localhost:5001/api/docs/`.

### Production build and preview

```bash
npm run build
npm run server
npm run preview
```

Vite preview defaults to port 4173 and its `/api` proxy targets port 5001. This is a local preview arrangement, not a production process manager.

### Docker Compose

```bash
docker compose up --build
```

Open `http://localhost:5173`; the API is reverse-proxied by Nginx. Data lives in the named `monitor-data` volume. `docker compose down` stops containers and keeps the volume. Docker build/runtime was not verified on the machine used for this guide.

### CI

`.github/workflows/ci.yml` runs on push and pull request, uses Ubuntu and Node 22, installs both lockfiles, then runs `npm test`, `npm run lint`, and `npm run build`. Its syntax was parsed locally; a GitHub run is not found in the checked history.

## 11. Limitations, bugs, and next improvements

### Verified documentation mismatches

- `README.md` still lists configurable thresholds and database-backed history as future improvements, although both are implemented in `server/src/store.js` and exposed in the dashboard/API.
- The README says the frontend “maintains” the last 30 chart readings. The current implementation requests the latest 30 persistent database readings from `/api/history?limit=30`; it does not build the chart history only in browser memory.
- The README’s host-monitoring description is accurate for a local backend. In Compose, `systeminformation` runs inside the API container and only sees the environment available to that container.

### Priority 1 — before exposing beyond a trusted local environment

- Add authentication/authorization and restrict CORS/bind address. Current API and UI have no access control.
- Verify Docker image build and runtime, including the system metrics actually visible from each supported Docker host.

### Priority 2 — data and operational reliability

- Add a metric-history retention policy or pruning job. At a five-second default, the collector schedules about 17,280 periodic samples per day (calculated: 86,400/5), plus an immediate sample at process startup. This is a schedule-based estimate, not observed successful writes. The table currently grows without a deletion policy.
- Handle collector child-process exit/restart more deliberately. `server.js` logs a non-zero exit but does not restart the child.
- Define behavior for collection failures beyond console logging; failed samples do not create a collector-health API field.
- Consider whether clearing logs should also reset `alert_state`. Currently, an alert already active at clear time will not be logged again until its state changes.

### Priority 3 — dashboard and polish

- Add automated React/browser tests for loading/offline, save, validation display, and confirmed clear flows.
- Split or lazy-load the chart bundle to address Vite’s 500 kB advisory.
- Decide whether mixed percent and millisecond values should use separate chart scales. Current `PerformanceChart.jsx` uses one `YAxis` for all four lines.
- Add pagination/retention for logs beyond the API’s 500-row maximum if larger history is needed.
- Revisit README’s “future improvements” list as features change; some original suggestions (configurable thresholds and persisted history) are now implemented.

WebSockets are not a current improvement requirement in code: five-second HTTP polling is already the chosen behavior. Add a streaming transport only if a future measured need justifies its extra lifecycle and deployment complexity.

## 12. Learning guide

### Suggested reading order

1. `README.md` — app purpose and run commands.
2. `src/App.jsx` — client data flow, polling, health calculation, and state.
3. `src/components/AlertSettings.jsx`, `LogViewer.jsx`, and `PerformanceChart.jsx` — user interactions and visual output.
4. `server/server.js` and `server/collector-worker.js` — parent/child startup, metric sources, and process shutdown.
5. `server/src/collector.js` — validation and scheduling.
6. `server/src/store.js` — schema, transactions, SQL, and alert state transitions.
7. `server/src/app.js` and `server/openapi.json` — HTTP contract and errors.
8. `server/test/api.test.js` — examples of expected behavior and failure cases.
9. `vite.config.js`, Docker files, and `.github/workflows/ci.yml` — local proxy, deployment, and CI wiring.

### Interview questions and grounded answers

1. **How do readings get into SQLite?** The API forks `collector-worker.js`; the worker gathers a sample and passes it through `createCollector()`. Valid samples call `store.saveMetrics()`, which inserts the timestamp and metrics in SQLite.
2. **Why does `GET /api/logs` not collect metrics?** It calls `store.listLogs()` only. The collector is scheduled independently, so a GET does not create new rows.
3. **How are duplicate alert events avoided?** `alert_state` stores each resource’s previous severity. A log is added when state changes to WARNING/CRITICAL or back to OK, not on each sample in the same state.
4. **What happens if ping fails?** Latency is stored as `null`. The network state becomes OFFLINE and one warning is logged on transition. A later valid sample logs recovery.
5. **How is SQL injection risk reduced?** Values are bound to prepared statements. Query structure is assembled only from fixed clauses and allow-listed levels, not user-provided SQL fragments.
6. **What happens before the first metric sample?** `GET /api/metrics` returns 503 `METRICS_UNAVAILABLE`; the collector begins an immediate collection at startup. Collection can still fail, so the UI retries on its next poll.
7. **How does alert configuration persist?** The API validates exact CPU/memory/disk objects and stores JSON in the `settings` table under `thresholds`.
8. **How is history shown?** The app requests the latest 30 saved history rows, converts timestamps for chart labels, and Recharts renders four lines. The database itself has no retention limit.
9. **How can this run in Compose?** Compose builds the API and static Nginx web service; Nginx forwards `/api` to the API container, and a named volume stores SQLite files. Runtime was not verified here.
10. **What would you improve first?** Before network exposure, add access control and restrict network access. For local operation, add a retention policy and child-process restart/health behavior. These priorities follow the current security and storage behavior, not a measured incident.

## 13. Resume facts

### Verified contribution areas

- React dashboard with reusable metric, history, system, alert, and log components (`src/`).
- Express API and a separate scheduled Node collector child process (`server/server.js`, `server/collector-worker.js`).
- SQLite persistence, thresholds, and state-transition alert events (`server/src/store.js`).
- Input validation and consistent JSON error responses (`server/src/app.js`).
- 12 passing API/store/collector tests (`server/test/api.test.js`); lint and build pass.
- Swagger/OpenAPI, Compose definitions, and CI workflow are present. Compose runtime and GitHub execution remain unverified.

### Draft bullets

- Built a React and Recharts system-monitoring dashboard that displays CPU, memory, disk, latency, host information, and recent saved history through an Express API.
- Implemented a separate Node collector process and SQLite-backed metric history, with transaction-based persistence and configurable warning/critical thresholds.
- Designed read-only log retrieval and state-transition event logging to avoid generating duplicate alerts on every dashboard request or sample.
- Added structured API validation/errors, OpenAPI/Swagger documentation, and a 12-test Node suite covering persistence, alerts, filtering, and failure cases.
- Added Docker Compose and GitHub Actions definitions for containerized deployment and CI; these definitions were syntax-checked but their remote/container runs remain to be verified.

Adjust the wording to match the work you personally authored and the environments where you have actually deployed it. Do not claim scale, uptime, user counts, or performance results; none are measured in the repository.

## 14. Ownership

### What Git shows

The checked history has two commits, both attributed to the Git author name `apurb-dev`, dated 2026-08-18: initial setup (`e70afd0`) and dashboard implementation (`9f03c68`). The author email is intentionally omitted. The work described in this guide is currently in the working tree and is not represented by those two commits; Git history cannot establish who made those uncommitted edits or whether AI assistance was used.

### Questions for the owner

- Is `apurb-dev` your Git identity, and did you author both recorded commits?
- Which parts of the current working-tree implementation did you personally write, review, or materially change?
- Was AI assistance used for any commits or current working-tree files? If so, what assistance would you like to disclose in interviews or project notes?
- Have you personally run Docker Compose or the GitHub Actions workflow since this guide’s checks? If so, record the environment and result before describing them as verified deployments.

## Could not verify

- Docker image build, Compose startup, and container-level metric behavior: Docker daemon unavailable during checks.
- A completed GitHub Actions run: workflow exists and parses, but no run is present in the checked history.
- Authentication, authorization, production hosting, load capacity, long-duration stability, and data-retention behavior: these are not implemented or measured here.
- Who authored the current uncommitted changes or whether AI assistance was used: Git history does not answer this.
