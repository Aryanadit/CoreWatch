# Security notes

CoreWatch is a single-administrator portfolio app. It has no registration, roles, password reset flow, or external identity provider.

## Login and sessions

- Configure one username and a bcrypt password hash with `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH`.
- The password hash is checked with bcryptjs. The plaintext password is never stored by CoreWatch.
- Successful login issues a random, HMAC-signed session cookie. It is HTTP-only, `SameSite=Strict`, and expires after eight hours.
- The cookie has the `Secure` attribute in production. For local HTTP development, `COOKIE_SECURE=false` is needed.
- Sessions are held in API memory. Logging out deletes the session. Restarting the API also ends active sessions.
- Login is limited to five attempts per IP address in a 15-minute window. The limiter is in memory and intended for the one-process app.

## Protected routes and request checks

The public endpoints are `/api/health`, `/api/auth/login`, and the Swagger/OpenAPI documentation. The API requires a session to read metrics, history, system information, logs, or alert settings. Alert updates and log deletion also require the configured frontend `Origin` to help prevent cross-site request forgery.

CORS permits the single `FRONTEND_ORIGIN` value. The app uses Helmet headers, JSON request bodies are limited to 16 KB, and validation errors use the existing JSON error shape. Production errors return a generic message instead of a stack trace.

## Secrets and limits

- Keep `.env` out of Git. `.env.example` contains placeholders only.
- Use a random `SESSION_SECRET` of at least 32 characters. Do not reuse the administrator password as the session key.
- Store backups outside the machine that runs CoreWatch.
- The in-memory sessions and rate limiter suit one API process. They do not coordinate across replicas; CoreWatch should run as one API instance while it uses this simple setup.
- Authentication protects the API, but the app is not a hardened public monitoring product. Do not use it to expose sensitive machine data to an untrusted audience.
