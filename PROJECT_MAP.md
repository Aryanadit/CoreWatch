# CoreWatch project map

## Application flow

- `src/App.jsx` checks the administrator session, loads dashboard data, and polls every five seconds.
- `src/components/Login.jsx` provides the single-admin login form. The dashboard header provides logout.
- `server/server.js` opens SQLite, starts Express, and forks `server/collector-worker.js`.
- `server/src/collector.js` validates and schedules metric samples.
- `server/src/store.js` persists metrics, alert settings, alert state, and logs in SQLite.
- `server/src/auth.js` verifies signed session cookies and stores active sessions in memory.
- `server/src/app.js` defines authentication, protected API routes, input validation, CORS, and error responses.

## Key configuration

- `vite.config.js` proxies relative `/api` requests to `http://localhost:5001` for local development.
- `Dockerfile`, `server/Dockerfile`, `docker-compose.yml`, and `deploy/nginx.conf` build and run the web/API containers. Nginx serves the frontend and forwards `/api` to the API service.
- The `monitor-data` volume stores the SQLite file at `/data/system-monitor.db` in Compose.
- `.env.example` lists local configuration placeholders. Copy it to `.env`, then set a bcrypt password hash and a random session secret.
- `.github/workflows/ci.yml` installs both dependency sets and runs tests, lint, and build on pushes and pull requests targeting `main`.

## API and checks

- Public: `/api/health`, `/api/auth/login`, `/api/docs/`, `/api/openapi.json`.
- Authenticated: `/api/auth/me`, `/api/auth/logout`, `/api/metrics`, `/api/history`, `/api/system`, `/api/logs`, and `/api/alerts`.
- `server/test/api.test.js` covers auth, rate limiting, protected routes, CORS/CSRF behavior, request validation, persistence, and collection transitions.
- From the repository root, run `npm test`, `npm run lint`, and `npm run build`.
