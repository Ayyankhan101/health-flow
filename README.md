# Healthflow

Healthflow collects a patient's **reported** medical history before an appointment
and hands a structured report to the doctor. It is not a diagnostic system — see
[CONTEXT.md](./CONTEXT.md) for the language the codebase uses and
[docs/](./docs) for the architecture decisions behind it.

## Prerequisites

- Node.js (see `package.json` `engines`-free setup: any Node running Next 15 works)
- Homebrew PostgreSQL 18 (`brew install postgresql@18`) — Docker is not used
- No external services required to develop: LLM and speech default to
  deterministic fake providers

## Quick start

```sh
# 1. Start the project-local Postgres 18 cluster (data lives in .pgdata/, port 5433)
/opt/homebrew/Cellar/postgresql@18/18.4/bin/postgres -D .pgdata -p 5433

# 2. One-time: create the databases, schema and demo data
npm run db:migrate
npm run db:seed

# 3. Run the app
npm run dev            # http://127.0.0.1:3055
```

`.env` holds local development settings (database URLs, providers, secrets);
`.env.example` documents every variable.

## What starts the database

ADR-0005: development and tests run against the in-repo Postgres cluster on
port 5433; production runs against Neon with the same driver, migrations and
schema. If `npm test` or `npm run db:migrate` fails with
`connect ECONNREFUSED 127.0.0.1:5433`, the cluster is not running — stop/start
it with:

```sh
/opt/homebrew/Cellar/postgresql@18/18.4/bin/pg_ctl -D .pgdata -o "-p 5433" -l /tmp/healthflow-pg.log start
# or
/opt/homebrew/Cellar/postgresql@18/18.4/bin/pg_ctl -D .pgdata stop
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Next dev server on port 3055 |
| `npm run check` | typecheck + boundary lint + unit tests (the gate before any landing) |
| `npm test` | unit/flow tests (Vitest, serial against the shared Postgres) |
| `npm run e2e` | Playwright suites (clinic sign-in, link issuance, patient interview, red-flag loop, report correction + review) |
| `npm run db:migrate` / `db:seed` / `db:reset` | schema and demo data |
| `npm run review:sheet` | printable clinician sign-off sheet covering all red-flag rules, questions and locales — output in `docs/` |
| `node capture-pics.mjs` | regenerates the 27-shot UI walkthrough in [pics/](./pics) against the running dev server |
| `npm run lint:boundaries` | enforces the package rules in [src/packages/README.md](./src/packages/README.md) |

## Before you change behaviour

Read [AGENTS.md](./AGENTS.md), [CONTEXT.md](./CONTEXT.md) and
[src/packages/README.md](./src/packages/README.md). Every behaviour change
starts as a failing test; every new patient-facing string must exist in all
four locales (`en`, `ur`, `roman_ur`, `ps`).
