# One VPS for the app and the database

Status: proposed. The Vercel and Supabase setup stays until the server is tried.

Two people work on the project, and paid seats on Vercel cost more than one rented
server. The app, PostgreSQL 18 and HTTPS therefore run on a single Ubuntu VPS, set up
by the scripts in [deploy/hostinger](../../deploy/hostinger/README.md). It follows
[ADR-0007](./0007-single-server-production.md), with a domain and TLS from the start,
so `COOKIE_SECURE` stays on.

## Consequences

- Updates, backups, monitoring and security are the team's work.
- If the server or its disk fails, the app and the database are both gone until
  restored from a copy kept elsewhere.
- A deploy is a command, not a push. It takes commits of `main` only, one at a time,
  and returns to the previous release when the health check fails. Schema changes are
  not reversed.
- Preview deployments per pull request are not provided.
