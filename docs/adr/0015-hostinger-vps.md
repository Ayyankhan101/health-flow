# One VPS for the app and the database

Status: accepted, and in use since 29 December 2026. Vercel now only sends visitors of
the old address on. The old site and its databases stay for two weeks as a way back.

Two people work on the project, and paid seats on Vercel cost more than one rented
server. The app, PostgreSQL 18 and HTTPS therefore run on a single Ubuntu VPS, set up
by the scripts in [deploy/hostinger](../../deploy/hostinger/README.md). It follows
[ADR-0007](./0007-single-server-production.md), with a domain and TLS from the start,
so `COOKIE_SECURE` stays on.

Both databases move with the app: the real one and the demo one, in one PostgreSQL. The
site keeps showing demo data until the owner decides otherwise. The real copy gets a new
encryption key, because it held no encrypted values yet and the old key cannot be read
back from Vercel. The demo copy keeps its key.

## Consequences

- Updates, backups, monitoring and security are the team's work.
- People sign in to the server with a password as well as with keys, because the owner
  asked for that. Repeated wrong guesses are shut out for a while (fail2ban).
- If the server or its disk fails, the app and the database are both gone until
  restored from a copy kept elsewhere.
- A deploy is a command, not a push. It takes commits of `main` only, one at a time,
  and returns to the previous release when the health check fails. Schema changes are
  not reversed.
- Preview deployments per pull request are not provided.
