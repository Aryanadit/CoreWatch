# Project test report

**Run date:** 2026-12-24
**Result:** Core build, API, collector, persistence, proxy, and dashboard checks passed.

This report records the checks run after the monitoring collector and dashboard changes. It is intended as a starting point for later maintenance; rerun the commands below after future changes.

## Environment

- macOS 27.0, Apple M5, arm64
- Node.js 22.22.2
- npm 10.9.7
- Frontend dependencies: React 19.2.8, Vite 8.2.1, Recharts 3.10.1
- Backend dependencies: Express 5.2.1, better-sqlite3 13.0.3, systeminformation 5.33.1

## Automated checks

| Check | Command | Result |
|---|---|---|
| Backend/API and collector suite | `npm test` | **12 passed, 0 failed** |
| ESLint | `npm run lint` | **Passed** |
| Production frontend build | `npm run build` | **Passed** |
| Patch whitespace check | `git diff --check` | **Passed** |
| Installed dependency tree | `npm ls --depth=0` and `npm --prefix server ls --depth=0` | **Passed; all declared packages resolved** |
| OpenAPI JSON and Swagger route | Covered by backend test | **Passed; spec parses and Swagger UI returns HTTP 200** |
| GitHub Actions workflow syntax | Ruby YAML parser | **Passed** |
| Compose configuration syntax | `docker compose config --quiet` | **Passed** |

The automated tests cover:

- Latest metrics and timestamped history responses
- Empty-history startup behavior (`503 METRICS_UNAVAILABLE` before the first sample)
- Read-only log GET behavior plus level and text filters
- SQLite metric history and threshold persistence after closing and reopening the database
- Health, system information, and log deletion routes
- OpenAPI specification and interactive Swagger UI routes
- Warning/critical threshold transitions and duplicate suppression
- Network measurement outage and recovery transitions
- Invalid collector readings being rejected
- Invalid limits, filters, alert payloads, malformed JSON, unknown routes, and system-information failures

## Live integration checks

Started the API, its collector child process, and Vite against a temporary SQLite database. Requests went through the configured Vite proxy.

- Vite dashboard page: HTTP 200
- API health: HTTP 200
- Collector-backed metrics: HTTP 200 with CPU, memory, disk, latency, and timestamp fields
- Persistent history: HTTP 200 with a saved sample
- System information: HTTP 200 with host data
- Alert threshold update and restore: HTTP 200
- Repeated GET `/api/logs`: log count unchanged
- Invalid history limit: HTTP 400 with `INVALID_LIMIT`
- DELETE `/api/logs`: HTTP 200; follow-up GET returned an empty list
- Temporary smoke-test database and its WAL files were removed after the check

Also started the **built production preview** with the API. The production page and `/api/health` through the preview proxy both returned HTTP 200.

GitHub Actions workflow YAML and Docker Compose configuration both parsed successfully. The Docker daemon is unavailable in this environment, so Docker images were not built and the Compose stack was not launched.

## Dashboard interaction checks

Opened the live dashboard in a browser and checked the rendered state:

- API status showed **ONLINE** with live metric cards, system information, chart history, alert controls, and logs
- Warning-level filtering and `Network latency` search narrowed the visible list as expected
- The **Clear Logs** action opened a confirmation dialog; cancelling it preserved the current logs
- At a 390 px viewport, metric cards and log controls adapted to the narrow layout and the document had no horizontal overflow

The visual check used the project's normal SQLite database so the collector could show real host readings. No alert threshold was saved and no logs were cleared; the running collector naturally appended readings during the check.

## Observations and limits

- Vite reports that the minified JavaScript bundle is about 552 kB, above its 500 kB advisory threshold. The build succeeds; this is a bundle-size warning, not a build failure.
- This host could not measure external ping latency during the live check. The application returned `latency: null`, displayed Network as offline, and recorded one warning for the outage transition. The test suite verifies that repeated failed measurements do not create a warning every collection cycle and that recovery is logged.
- The browser check covered a 390 px viewport and the visible filter/search/confirmation flow. No automated screenshot, accessibility audit, long-duration stability run, or deployment-environment test is configured in this repository.
- Docker Compose syntax is checked, but the actual container build/runtime still needs verification on a machine with Docker running. The GitHub Actions workflow is syntactically valid but has not yet run on GitHub.

## Re-run

From the repository root:

```bash
npm test
npm run lint
npm run build
```

For a live development check, start `npm run server` and `npm run dev` in separate terminals. The API defaults to port 5001 and the dashboard to port 5173. `npm run preview` serves the built frontend and proxies `/api` to port 5001.
