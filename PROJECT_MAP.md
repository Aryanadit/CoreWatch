# Project map

This file records the purpose and key behavior of files inspected while bringing the app up. Start here before rereading implementation files. Update the relevant entry when a file's behavior changes.

## Start here

- `README.md` — user-facing setup, run instructions, architecture, and API overview.
- `package.json` — frontend scripts and dependencies. `npm run dev` starts Vite; `npm run server` starts the API from the repository root.
- `vite.config.js` — React plugin and development proxy from `/api` to `http://localhost:5001`.
- `Dockerfile`, `docker-compose.yml`, `deploy/nginx.conf` — production frontend image, API/frontend services, persistent volume, and `/api` reverse proxy.
- `.github/workflows/ci.yml` — GitHub Actions dependency install, tests, lint, and frontend build.

## Frontend

- `src/main.jsx` — React app mount and global stylesheet imports.
- `src/App.jsx` — dashboard state, API polling, health score, connection/loading states, clear-log confirmation, and composition of dashboard sections. API calls use relative `/api` URLs, which Vite proxies during development.
- `src/components/AlertSettings.jsx` — editable warning and critical CPU, memory, and disk thresholds.
- `src/components/Header.jsx` — title and backend connection status.
- `src/components/MetricCard.jsx` — reusable metric display card.
- `src/components/PerformanceChart.jsx` — Recharts view of the latest persistent CPU, memory, disk, and latency samples.
- `src/components/SystemInfo.jsx` — host and hardware information panel.
- `src/components/LogViewer.jsx` — log filtering/search, counts, refresh, clear controls, and empty state.
- `src/index.css`, `src/App.css` — global and dashboard styling.

## Backend

- `server/server.js` — Express API on port 5001 by default (override with `PORT`), creates SQLite storage, and launches/stops the collector child process.
- `server/collector-worker.js` — separate Node child process that samples the host and persists metric readings every five seconds.
- `server/src/collector.js` — scheduled collection and metric validation used by the collector child process.
- `server/src/store.js` — SQLite schema, persistent metric history, read-only log queries, threshold persistence, and alert transition evaluation.
- `server/src/app.js` — API routes, query/body validation, and consistent JSON errors.
- `server/openapi.json` — OpenAPI 3.0 contract rendered through Swagger UI at `/api/docs/`.
- `server/test/api.test.js` — API, read-only log behavior, filtering, collector alerts, validation, and failure-path tests (`npm test` in `server/`).
- `server/package.json` — backend runtime dependencies. Install with `npm ci` from `server/`.
- SQLite file `server/system-monitor.db` is created at runtime. Set `DATABASE_PATH` to override its location and `COLLECT_INTERVAL_MS` to change the collection cadence (default 5000).

## Checks

- `npm run build` — production frontend build.
- `npm run lint` — ESLint checks for the frontend project.
- Backend API routes are declared in `server/src/app.js`: `/api/health`, `/api/metrics`, `/api/history`, `/api/logs` (GET/DELETE), `/api/alerts` (GET/PUT), and `/api/system`.

## Files inspected

Read the entries above as the summary of the inspected source. Other assets and configuration files have not been reviewed in depth yet.
