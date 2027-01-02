<p align="center"><img src="./public/img/logo-round.webp" alt="Shifa Flow" width="200"></p>

# Shifa Flow

A patient describes their symptoms, the app turns that into a structured report,
and the patient books a video visit with a verified doctor who reviews the
report, writes notes and issues a prescription. It never diagnoses or
recommends medicine. Patients can speak instead of type, and hear each question
read aloud, once a speech service is set (`SPEECH_PROVIDER`; `fake` is only for
development). They can use Urdu, Roman Urdu or Pashto; the doctor reads it in English
with the patient's own words under it. Each doctor can choose or write the questions
their own patients are asked. See [CONTEXT.md](./CONTEXT.md) for the
language the code uses and [docs/adr/0010-srs-first-mvp.md](./docs/adr/0010-srs-first-mvp.md) for
the scope decision.

## Run it locally

Needs Node.js 22 or newer and Docker.

```sh
npm run local
```

It installs dependencies, writes `.env` with fresh secrets (an existing one is
left alone), starts Postgres, applies the schema, adds fictional demo people and
opens the dev server on http://127.0.0.1:3055. Sign-in details for the demo
people are at the top of `scripts/seed.ts`. If `DATABASE_URL` already points at
a running local Postgres, Docker is not needed.

To run the tests, also create a second database once:

```sh
docker compose exec db createdb -U postgres healthflow_mvp_test
npm run check
```

## Deploy

The live site runs on one server: see
[deploy/hostinger/README.md](./deploy/hostinger/README.md). For a separate test site on
Vercel and Supabase, follow [docs/deployment.md](./docs/deployment.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm run local` | set up everything and start the dev server |
| `npm run dev` | Dev server on port 3055 |
| `npm run check` | typecheck, boundary lint and unit tests |
| `npm run build` | production build |
| `npm run test:e2e` | browser tests of the last build; needs `E2E_DATABASE_URL` (see `e2e/playwright.config.ts`) |
| `npm run db:migrate` / `db:seed` / `db:reset` | schema and development data |
| `npm run admin:create` | create an administrator (see `scripts/create-admin.ts`) |
| `npm run review:sheet` | clinician sign-off sheet, written to `docs/` |

## Before you change behaviour

Read [AGENTS.md](./AGENTS.md), [CONTEXT.md](./CONTEXT.md) and
[src/packages/README.md](./src/packages/README.md). Every behaviour change starts
as a failing test; every patient-facing string must exist in `en`, `ur`,
`roman_ur` and `ps`.
