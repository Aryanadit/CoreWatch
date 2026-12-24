# CoreWatch project guide

CoreWatch is a React/Vite dashboard backed by an Express API and a separate Node metric collector. SQLite stores samples, alert settings, alert state, and event logs. The browser uses same-origin relative `/api` requests through Vite in development and Nginx in Compose.

## Main code paths

| Area | Files |
|---|---|
| Dashboard and login | `src/App.jsx`, `src/components/Login.jsx`, `src/components/Header.jsx` |
| API and authentication | `server/src/app.js`, `server/src/auth.js` |
| Collector process | `server/server.js`, `server/collector-worker.js`, `server/src/collector.js` |
| SQLite persistence and alert transitions | `server/src/store.js` |
| API documentation | `server/openapi.json`, served at `/api/docs/` |
| Container setup | `Dockerfile`, `server/Dockerfile`, `docker-compose.yml`, `deploy/nginx.conf` |
| Automated checks | `server/test/api.test.js`, `.github/workflows/ci.yml` |

## Request and data flow

```mermaid
flowchart LR
  Browser[React dashboard] -->|same-origin /api| Nginx[Nginx or Vite proxy]
  Nginx --> API[Express API]
  API --> Auth[Single admin session check]
  API --> DB[(SQLite)]
  API --> Worker[Collector child process]
  Worker --> DB
  Worker --> Sources[systeminformation and ping]
```

The collector samples every five seconds by default. In Compose, metrics are limited to what the API container can see; they should not be described as complete host metrics without verifying the host-specific configuration.

## Authentication summary

One administrator is configured through environment variables. CoreWatch stores only the bcrypt password hash in its environment, issues a signed HTTP-only session cookie, and protects metric, system, log, and alert routes. Alert updates and log deletion require the configured frontend origin. See [SECURITY.md](SECURITY.md) for the choices and limits.

## Run and verify

```bash
npm ci
npm --prefix server ci
npm test
npm run lint
npm run build
```

For local setup and Compose instructions, see the [README](../README.md). Deployment is not configured or performed; see [DEPLOYMENT.md](DEPLOYMENT.md) for a small suggested path and provider comparison.
