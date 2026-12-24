# Deployment notes

CoreWatch has not been deployed publicly. The steps below are a small future deployment plan; creating a cloud account, server, DNS record, or public deployment still requires the owner to do those steps.

## Hosting options

| Option | Fit for this repo | Approximate cost and tradeoff |
|---|---|---|
| DigitalOcean Droplet | Best fit for using the existing Docker Compose file and named SQLite volume as-is. | A Basic 1 GiB Droplet is currently listed at about $6/month. It is a self-managed Linux VM; backups and any extra resources cost more. [Droplet pricing](https://www.digitalocean.com/pricing/droplets) |
| Render | Managed HTTPS and persistent disks; web and API containers would need to be configured as separate services. | The smallest paid service starts at $7/month, and persistent disks are $0.25/GB/month. Free services cannot use persistent disks. [Pricing](https://render.com/pricing) · [Disk docs](https://render.com/docs/disks) |
| Railway | Supports Dockerfiles and persistent volumes, but the Compose app must be represented as services; Railway does not run the Compose file as its production orchestrator. | Hobby is $5/month and resource usage is metered; volume storage is $0.15/GB/month. [Pricing](https://docs.railway.com/pricing) · [Compose deployment guide](https://railway.com/guides/docker-compose) |

**Recommendation:** use a small DigitalOcean Droplet for a portfolio demo because it can run the current Compose setup without splitting the web and API services. A 1 GiB plan is the practical starting point; confirm the live price and resource use before purchasing.

## Architecture and environment

Use one Linux VM with Docker Engine and Compose. The `web` Nginx container is the public entry point and proxies `/api` to the private API container. The API and metric collector use the named `monitor-data` volume mounted at `/data`.

Set these values in a private `.env` file on the VM:

| Variable | Purpose |
|---|---|
| `ADMIN_USERNAME` | The one administrator username |
| `ADMIN_PASSWORD_HASH` | bcrypt hash for the administrator password |
| `SESSION_SECRET` | Random session-signing key, 32 or more characters |
| `FRONTEND_ORIGIN` | Exact public origin, such as `https://corewatch.example.com` |
| `COOKIE_SECURE` | Set to `true` when public HTTPS is enabled |
| `WEB_PORT` | Local port for the Nginx container, default `5173` |
| `COLLECT_INTERVAL_MS` | Collector interval in milliseconds, default `5000` |
| `DATABASE_PATH` | Leave the Compose default `/data/system-monitor.db` |

Do not put secrets in the repository, Dockerfile, README, or screenshots.

## Deployment steps

1. Create a small Ubuntu Droplet and point a domain's DNS `A` record at its public IP.
2. Install Docker Engine and the Compose plugin. Allow SSH, HTTP, and HTTPS through the firewall.
3. Clone the repository and create `.env` on the VM using a bcrypt password hash and a random session key.
4. Set `FRONTEND_ORIGIN=https://your-domain` and `COOKIE_SECURE=true`.
5. Put Caddy on the VM as a host reverse proxy to `127.0.0.1:5173`. Caddy can request and renew a certificate when the DNS record is public and ports 80 and 443 reach the VM. See [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https).
6. Run `docker compose up --build -d`, then check `docker compose ps` and `docker compose logs`.
7. Open the HTTPS URL and verify login, logout, metrics, alerts, logs, and the Swagger page. Keep the API port private.

The Compose web port binds to loopback, so it is not directly exposed on the VM's public interface. Caddy is the public TLS entry point. No deployment has been attempted as part of this task.

Example Caddyfile entry (replace the hostname):

```caddyfile
corewatch.example.com {
    reverse_proxy 127.0.0.1:5173
}
```

## Backups

SQLite data lives in the `monitor-data` Docker volume. Create a consistent SQLite backup with the database backup API, then copy the backup off the VM. One simple command from the repo directory is:

```bash
docker compose exec -T api node -e 'const fs=require("node:fs");const Database=require("better-sqlite3");fs.mkdirSync("/data/backups",{recursive:true});const db=new Database(process.env.DATABASE_PATH,{readonly:true});db.backup(`/data/backups/corewatch-${new Date().toISOString().replaceAll(":","-")}.db`).then(()=>db.close())'
```

Download the backup file from the volume before relying on it. Test restores on a separate copy, not on the live database. A Docker volume is persistence across container recreation, not a backup by itself.
