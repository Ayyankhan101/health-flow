# Single-server production: Postgres on the same Arch box, reached over HTTP by IP

Status: accepted for a server of one's own. The live site now also deploys to
Vercel with a hosted database (see [deployment.md](../deployment.md)), where
traffic is HTTPS and `COOKIE_SECURE=0` is refused at start.

Production runs on a personal Arch Linux server: the app and a local
PostgreSQL 18 cluster live on the same machine (`/srv/healthflow`, systemd
units), and clients reach it by IP over plain HTTP for now
(`APP_ORIGIN=http://<ip>:3055`, `COOKIE_SECURE=0`). This supersedes the
Neon clause of [ADR-0005](./0005-postgres-everywhere.md) while keeping its
core: one `pg` driver, plain SQL migrations and the same schema in
development, tests and production — only the host of the cluster changed.

## Why

- One machine, no external database account, no network hop for the app's
  only data store; the dev cluster (`.pgdata/`, port 5433) and production are
  the same Postgres major version, so migrations are exercised unchanged.
- The server is already reachable over a private Tailscale network, which
  keeps an HTTP-only deployment off the public internet until a domain and
  TLS exist.

## Consequences

- Backups are this box's responsibility: a systemd timer runs `pg_dump` to a
  rotating directory. Losing the disk loses the data unless that timer (or
  a copy off-box) runs.
- `COOKIE_SECURE=0` makes the session cookie plain and the session cookie
  name falls back to `hf_session` — `__Host-` requires `Secure`, so
  `sessionCookieName()` and `sessionCookieSecure()` move together
  (`src/lib/server/http.ts`, tested in `src/lib/tests/startup-check.test.ts`).
- The app refuses to start in production without both secrets, a database URL
  and `APP_ORIGIN` (`src/lib/startup-check.ts`).
- TLS (and with it `COOKIE_SECURE=1` and the `__Host-` prefix) is a later
  step: put Caddy or nginx in front, set `APP_ORIGIN=https://…`, flip
  `COOKIE_SECURE` back on, restart.
- Postgres must be enabled to survive reboots
  (`systemctl enable --now postgresql`); the app unit `After=` it.
