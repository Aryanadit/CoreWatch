# CoreWatch – System Monitoring & Observability Dashboard

[![CoreWatch CI](https://github.com/Aryanadit/CoreWatch/actions/workflows/ci.yml/badge.svg)](https://github.com/Aryanadit/CoreWatch/actions/workflows/ci.yml)

**Created and maintained by [Aryanadit](https://github.com/Aryanadit).** CoreWatch is an original project authored and developed by Aryanadit.

CoreWatch is a small full-stack dashboard for viewing CPU, memory, disk, and network latency samples from the machine visible to its Node.js backend. A separate Node child process collects metrics every five seconds by default. Express serves the API, SQLite stores history and alert events, and React presents the dashboard.

## Screenshots

Capture screenshots from the running app after signing in, then add the image files under `docs/screenshots/`. Do not use generated mockups:

- Main dashboard with the metric cards and performance chart
- Alert settings and system information
- Event logs

The chart, alert form, system information, and log list are sections of the same dashboard page.

## Features

- Live CPU, memory, disk, and network latency readings with a five-second default refresh
- Recent metric history and a simplified system health score
- Single-administrator login and logout
- Configurable warning and critical thresholds with event logging
- Searchable and filterable logs
- SQLite persistence across container restarts
- Swagger UI and an OpenAPI document
- Docker Compose setup and GitHub Actions checks

## Stack

| Part | Technology |
|---|---|
| Frontend | React, Vite, Recharts |
| API | Node.js 22, Express |
| Collector | Node child process, `systeminformation`, `ping` |
| Storage | SQLite with `better-sqlite3` |
| Web server | Nginx |
| Tests | Node.js built-in test runner |
| Basic security | bcryptjs, HTTP-only cookies, Helmet, express-rate-limit |

## Architecture

```mermaid
flowchart LR
  Browser[Browser: dashboard and login] -->|same-origin HTTP /api| Nginx[Nginx]
  Nginx -->|/api proxy| API[Express API]
  API -->|fork on startup| Collector[Metric collector child process]
  API --> DB[(SQLite database)]
  Collector -->|samples and alert events| DB
  Collector -->|systeminformation and ping| Machine[Metrics visible to backend]
```

The React app uses relative `/api` URLs. Vite proxies those requests in local development; Nginx proxies them in Docker Compose. In a container, system information reflects what the API container can see and may not represent the complete host.

## Repository layout

```text
src/                     React dashboard and components
server/server.js         Express startup and collector process management
server/collector-worker.js  Scheduled metric collection
server/src/app.js        API routes, validation, and authentication
server/src/auth.js       Signed session cookies and in-memory sessions
server/src/store.js      SQLite schema and persistence
server/test/api.test.js  API, auth, and collector tests
deploy/nginx.conf        Static frontend and /api reverse proxy
docker-compose.yml       Web/API services and persistent SQLite volume
docs/                    Project, security, and deployment notes
```

## Local setup

Use Node.js 22. Install dependencies from the repository root:

```bash
npm ci
npm --prefix server ci
cp .env.example .env
```

Create a bcrypt password hash without putting the password in shell history. In a terminal, run:

```bash
read -s -p "Administrator password: " ADMIN_PASSWORD; printf '\n'
export ADMIN_PASSWORD
cd server
node -e 'require("bcryptjs").hash(process.env.ADMIN_PASSWORD, 12).then(console.log)'
unset ADMIN_PASSWORD
cd ..
```

Put the printed hash in `.env` as a single-quoted value, for example `ADMIN_PASSWORD_HASH='$2b$12$…'`. Set `SESSION_SECRET` to a random value of at least 32 characters, for example `openssl rand -hex 32`. Keep `.env` private; it is ignored by Git.

Start the API with the environment loaded, then start Vite in a second terminal:

```bash
set -a; source .env; set +a
npm run server
```

```bash
npm run dev
```

Open `http://localhost:5173` and sign in with the configured username and password. For local HTTP, keep `COOKIE_SECURE=false`. For an HTTPS deployment, set it to `true`.

## Docker Compose

After filling in `.env`, start the stack:

```bash
docker compose up --build -d
docker compose ps
```

Open `http://localhost:5173`. Stop the services with `docker compose down`; this preserves the named SQLite volume. Avoid `docker compose down -v` if you want to keep metric history.

## API and tests

- Swagger UI: `http://localhost:5173/api/docs/`
- OpenAPI JSON: `http://localhost:5173/api/openapi.json`
- Health check: `http://localhost:5173/api/health` (public)
- All metric, history, system, log, and alert routes require the administrator session.

Run checks from the repository root:

```bash
npm test
npm run lint
npm run build
docker compose config
```

## CI

The [CoreWatch CI workflow](.github/workflows/ci.yml) runs on pushes to `main` and pull requests targeting `main`.

## Security and deployment

There is no public registration. The configured bcrypt hash and session signing key come from environment variables. Sessions are kept in API memory and end when the API restarts. For a short explanation of the cookie, CORS, CSRF, and rate-limit choices, see [docs/SECURITY.md](docs/SECURITY.md).

The recommended hosting option and a manual deployment outline are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). CoreWatch has not been deployed publicly; no demo URL is available yet.
