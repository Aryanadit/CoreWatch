# CoreWatch verification report

## Dependency installation and code checks

| Check | Result |
|---|---|
| `npm ci` | Passed |
| `npm --prefix server ci` | Passed |
| `npm test` | **18 passed, 0 failed** |
| `npm run lint` | Passed |
| `npm run build` | Passed; Vite reports the existing advisory that the minified JS bundle is over 500 kB |
| `docker compose config --quiet` | Passed with a temporary local-only test environment file |

The Node test suite covers successful and invalid login, logout, unauthenticated access, protected alert/log operations, same-origin write checks, login throttling, secure cookie flags, Helmet headers, request size limits, existing API validation, SQLite persistence, and collector transitions.

## Docker smoke check

Built and started the web/API Compose stack with disposable credentials in a temporary file outside the repository. The web container loaded the dashboard; logging in showed live metrics and history; logging out returned to the login screen. `/api/health` and Swagger returned HTTP 200 without a session, while metrics, history, alerts, and logs returned HTTP 401.

The SQLite history count changed from 5 to 6 after restarting the API, confirming that the Compose volume retained data. Existing alert settings and logs were not edited or cleared. The containers were stopped with `docker compose down`; the database volume was retained.

## Not verified

- No deployment to a public host has been made.
- No GitHub Actions run was triggered because the changes have not been pushed.
- Screenshots were viewed in the browser during the local check but were not saved as repository files. Capture the main dashboard, chart, alert settings, system information, and logs manually into `docs/screenshots/` before publishing the README.
- Authentication was tested locally over HTTP with `COOKIE_SECURE=false`; the `Secure` cookie attribute is covered by a unit test. Public HTTPS has not been exercised.
