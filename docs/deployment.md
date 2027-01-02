<p align="center"><img src="../public/img/logo-round.webp" alt="Shifa Flow" width="200"></p>

# Deployment notes

## Where the live site runs

Since 29 December 2026 the live site, the app and both databases, runs on one rented
server. Set-up, releases, settings, backups and faults are in
[deploy/hostinger/README.md](../deploy/hostinger/README.md); the reasons are in
[ADR-0015](./adr/0015-hostinger-vps.md). Merging to `main` puts nothing live: a release
is `sudo healthflow-deploy` on the server.

`https://shifa-flow.vercel.app` only sends visitors on to `https://shifaflow.tech`, and so
does the older address, `https://healthflow-seven.vercel.app`. Both belong to the Vercel
project `shifa-flow`, which was called `healthflow` until 1 January 2027. One routing rule
of that project does it ("Send visitors to shifaflow.tech", see `vercel routes list`), and
it comes before everything that is deployed there.
**Do not make any production deployment on that Vercel project and do not run
`scripts/data-mode.sh` against it.** Our plan can go back by one deployment only, so a new
one would take the way back below away.

The old site and its databases stay until about 12 January 2027. The way back has two
steps, in this order. First switch the routing rule off, because it also covers the old
site: `vercel routes disable "Send visitors to shifaflow.tech"`, then
`vercel routes publish`. Then use Vercel's Instant Rollback to the last deployment of the
app. Whatever was entered on the new server since the switch is not in the old database.

## Vercel + Supabase (for a separate test site)

Use test data only. Translations, intake wording and consent text are not yet
reviewed, and nothing makes backups by itself: see [Backups](#backups).

### 1. Supabase

1. Create a project. Choose a region, and use the same one on Vercel.
2. Open **Connect** and copy the **Transaction pooler** string (port 6543). Put
   your database password in it. Do not use the direct `db.<ref>.supabase.co`
   host: it is IPv6 only and Vercel cannot reach it.
3. In the API settings, turn the **Data API** off; the app does not use it. The
   schema also turns on row level security, so the REST API cannot read the
   tables if it is left on.

### 2. Vercel

1. Import the GitHub repository. Vercel detects Next.js; change no build settings.
2. Before the first deploy, add these environment variables:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | the pooler string from Supabase |
   | `SESSION_SECRET` | `openssl rand -hex 32` |
   | `DATABASE_CA_CERT` | the PEM text of the Supabase CA certificate (Database Settings, SSL Configuration, in the Supabase dashboard) |
   | `PHONE_ENCRYPTION_KEY` | a second `openssl rand -hex 32`, kept safe |
   | `LLM_PROVIDER` | `fake` (or a real provider with its key) |
   | `SPEECH_PROVIDER` | `azure` with its key and endpoint (`fake` types "mock transcript" and reads the questions as silence, so it is only for tests) |

   `APP_ORIGIN` is only needed for a custom domain; Vercel's own addresses are
   accepted automatically. A preview that has its own hosted `DATABASE_URL` needs
   `SESSION_SECRET` and `DATABASE_CA_CERT` too.
3. Deploy. A production build applies the schema to the database before it
   builds. Preview builds never do, so keep previews on a separate database or
   leave `DATABASE_URL` set for Production only.

### 3. First accounts

There is no sign-up for administrators. From your machine:

```sh
DATABASE_URL='<pooler string>' ADMIN_NAME='Your Name' ADMIN_EMAIL='you@example.com' \
ADMIN_PASSWORD='<12 characters or more>' npm run admin:create
```

Doctors register at `/join` and the administrator approves them. Patients
register at `/register`.

For demo doctors and a demo patient instead, run the seed with a password of your
own. It creates the demo administrator too, and refuses a hosted database
without `SEED_PASSWORD`:

```sh
DATABASE_URL='<pooler string>' SEED_PASSWORD='<your own>' npm run db:seed
```

### Limits on Vercel

- Request bodies stop at 4.5 MB, so documents and voice clips are capped at 3 MB.
- Video calls need a relay on many mobile and office networks: Cloudflare's, or a TURN server of your own (see [Environment variables](#environment-variables)).

### Voice service (optional, likely to fail on Vercel)

`vercel.json` deploys two services in one project: `app` (public, everything under
`/`) and `voice` (the Python speech-to-text sidecar in `voice/`, internal only).
Vercel injects the voice service's address into `app` as `VOICE_SIDECAR_URL`
(a binding), so nothing is set by hand.

To use it, add to the Vercel environment variables:

| Name | Value |
| --- | --- |
| `SPEECH_PROVIDER` | `local` (instead of `fake`) |
| `VERCEL_SUPPORT_LARGE_FUNCTIONS` | `1` (the sidecar is larger than the default 250 MB) |

Be aware: the two speech models are about 5 GB and are downloaded to `/tmp` each
time the service starts cold, and each needs about 4 GB of memory. That is more
than a Hobby function has and at the edge of a Pro one, so expect timeouts or
out-of-memory errors. With `SPEECH_PROVIDER=fake` the service can stay deployed
and unused, and the app works normally. For real voice input without this risk
use `SPEECH_PROVIDER=azure` with its key and endpoint.

## Demo data on the live site

The live address can show a second, fictional database instead of the real one, with
a banner on every page ("Demo mode: every patient, doctor and record on this site is
fictional…"), and switch back. Use it for demonstrations, not for real patients.

On the live server, change `DATA_MODE` in `/etc/healthflow/env` and restart the app
([Settings](../deploy/hostinger/README.md#settings)). A deploy there migrates and backs
up both databases. The set-up and the script below are for a site on Vercel.

How it works. `DATA_MODE` is unset or `real` for the real data and `demo` for the
demo data. In demo mode the app reads `DEMO_DATABASE_URL`, `DEMO_PHONE_ENCRYPTION_KEY`
and `DEMO_SESSION_SECRET` instead of `DATABASE_URL`, `PHONE_ENCRYPTION_KEY` and
`SESSION_SECRET`. All three must be set, and a missing one stops the site rather than
falling back to a real value: the demo rows are encrypted with the demo key, so a mixed
set would write real data into the demo database or fail to read it. The real variables
are never changed by the switch, which matters because the real encryption key cannot
be read back from Vercel.

One-time setup:

1. Make a separate Supabase project for the demo data. It must never be the real one.
2. Bring it to the current schema:
   `DATABASE_URL='<demo pooler string>' npm run db:migrate`. A production build only
   ever migrates the real database, so repeat this by hand after every new migration.
3. Fill it with fictional data only. Run the filler with `DATABASE_URL`,
   `PHONE_ENCRYPTION_KEY` and `SESSION_SECRET` all set to the demo values, because
   rows are encrypted with the key present when they are written; rows written with
   any other key cannot be read in demo mode. `npm run db:seed` and
   `scripts/demo-flood.ts` (it asks for `DEMO_FLOOD_CONFIRM`) both work this way. Then
   add the [example health records](#example-health-records).
4. Put its URL in `~/healthflow-demo.env` as `DATABASE_URL`, and its own
   `PHONE_ENCRYPTION_KEY` and `SESSION_SECRET` in `~/healthflow-demo.keys.env`.
5. `scripts/data-mode.sh setup` stores them on Vercel Production as the three `DEMO_*`
   variables. Nothing changes on the live site yet.

Switching:

```sh
scripts/data-mode.sh status      # which data the live site serves
scripts/data-mode.sh demo        # demo data, banner on every page
scripts/data-mode.sh real        # the real data again
scripts/data-mode.sh demo --dry-run   # show the commands, change nothing
```

A switch sets `DATA_MODE` on Production and redeploys the current Production
deployment, then waits until `/api/health` reports the new mode. Vercel applies a
changed variable only to a new deployment, so it takes a few minutes.

### Example health records

`scripts/demo-records.ts` adds four fictional patients, one for each language, each with
about half a year of visits: intakes with their five questions, reviewed reports, notes,
prescriptions, a cancelled visit, a coming visit and an unfinished intake. It needs the
demo administrator and an approved demo doctor for each field it uses (`demo-flood.ts`
makes both) and makes no AI call. It changes no other account; the demo doctors only get
the times and visits of these four. A second run changes nothing
for a patient who is complete and makes a half-made one again.

| Sign in as | Language |
| --- | --- |
| `record.en@demo.example.test` | English |
| `record.ur@demo.example.test` | Urdu |
| `record.roman@demo.example.test` | Roman Urdu |
| `record.ps@demo.example.test` | Pashto (a parent, for a child) |

The password is that of the demo doctors. To see a record as a doctor does, sign in as
`doctor01@demo.example.test`, who has a coming visit with each of them. When that visit
has ended, `doctor01` sees only their own visits (ADR 0020), so book a new one first.

On the live server, as root, after a backup of both databases:

```sh
healthflow-backup
cd /srv/healthflow/current
set -a; . /etc/healthflow/env; set +a
runuser -u healthflow -- env HOME=/var/lib/healthflow \
  DEMO_RECORDS_CONFIRM=this-is-a-demo-database npx tsx scripts/demo-records.ts
```

It runs only with `DATA_MODE=demo`, prints the address of the demo database first, and
stops when that database has no demo administrator. The coming visits are about ten days
ahead of the day it runs; after that they are in the past. The Urdu, Roman Urdu and Pashto
texts were not checked by a native speaker, nor the medical content by a doctor.

### Open times of the demo doctors

`scripts/demo-times.ts` keeps times to book open for the approved demo doctors: six on
every one of the next 30 days that has none. The server runs it every night with
`healthflow-demo-times.timer` (see `deploy/hostinger/README.md`). It writes only open
times, only for accounts under `@demo.example.test`, and runs only with `DATA_MODE=demo`.

While the site is in demo mode:

- Every visitor sees fictional data. Real accounts do not exist there, so real users
  cannot sign in, and anything a visitor enters, including a booking or an intake,
  goes to the demo database and is not seen by any real doctor.
- The accounts of `demo-flood.ts` and `demo-records.ts` (`doctor01` to `doctor20`,
  `patient001` to `patient100` and the four `record.` accounts) have a picture. A computer
  made the pictures with Z-Image-Turbo (Apache 2.0): they are not photographs of anyone.
  They are files in `public/img/people`, found by the address of the account
  (`src/lib/server/demo-photos.ts`), so nothing has to be run for them. Everybody else,
  and everybody in the real data, has their initials.
- Sessions do not carry over in either direction: people sign in again after a switch.
- On Vercel the demo database is not backed up. It may be reset at any time.

## Backups

The live server dumps both databases daily and before every deploy: see
[its guide](../deploy/hostinger/README.md#backups). For a hosted database:

```sh
DATABASE_URL='<session pooler string, port 5432>' \
DATABASE_CA_CERT="$(cat <the Supabase CA certificate>)" bash scripts/backup.sh
```

This writes a dump to `~/HealthflowBackups` (or `HEALTHFLOW_BACKUP_DIR`), restores it
into a throwaway Postgres on your machine and compares the row count of every table. It
keeps the file only if they match. The local Postgres tools must be at least as new as
the hosted server; point `POSTGRES_BIN` at them if they are not on the path.

- Run it before every migration of a database with real data, and on a schedule once
  real patients use the site. Nothing runs it for you.
- Keep that database's `PHONE_ENCRYPTION_KEY` somewhere safe that is not beside the dump.
  A dump cannot be read without it.
- To restore a Supabase dump into any other Postgres, leave out the `pg_attver` settings
  the way the script does; `pg_restore` alone stops at the first table.
- Never put a dump in this repository or in a GitHub artifact: the repository is public.
- Delete old dumps. They still hold patients who removed their account since.

## Monitoring

`.github/workflows/health.yml` asks `/api/health` every 30 minutes and fails when the
site or its database does not answer; GitHub then sends an e-mail. It does nothing until
the repository variable `HEALTH_URL` holds the full address of `/api/health`. The check
does not follow redirects and counts one as success, so give it the address of the server
itself: `https://shifaflow.tech/api/health` since 2 January 2027. The two Vercel addresses
only redirect, so a check on them would always pass. GitHub may
start a scheduled run late, and stops the schedule after 60 days without a commit.

Every night the server checks that nobody changed or removed an entry of the audit log
(`healthflow-audit-check.timer`). A break shows on the administrator's overview and in
the journal. What to do then is in `deploy/hostinger/README.md`.

## Sealing the rows of an earlier release

[ADR-0013](./adr/0013-sealed-details-and-account-removal.md) encrypts names and contacts.
The new release reads both plain and sealed rows, so the site works before this step, but
rows written earlier stay in plain text until you run it. Do each database in this order:

1. Back it up with `scripts/backup.sh`.
2. Apply migration `0015`. A production build does this for the real database. For the
   demo database, run `npm run db:migrate` by hand **before** the deployment, because the
   new release cannot sign anybody in without the new columns. The older release keeps
   working with them.
3. Deploy the new release and sign in once. **From here on, do not use Vercel's Instant
   Rollback to a release from before ADR-0013.** Everything written since is encrypted:
   an older release cannot sign those people in, and it erases a red flag without an
   error when the patient answers the next question. Fix forward, or restore the backup
   together with the older release.
4. Try the sealing, then do it. Set `DATABASE_URL` and `PHONE_ENCRYPTION_KEY` of the same
   database:

   ```sh
   npm run db:seal            # counts the rows, changes nothing
   npm run db:seal -- --yes   # encrypts them
   ```

   It stops without changing anything if the key does not open what is already stored.
5. Sign in again as a patient, a doctor and an admin.

## Going back past the doctors' own questions

Migration `0017` of [ADR-0018](./adr/0018-each-doctor-their-own-questions.md) only adds, so
an older release runs with it. That release does not know a doctor's own questions,
though. Do this for each database, `healthflow` and `healthflow_demo`:

1. Back it up.
2. Stop the service.
3. Close the intakes that are waiting for an answer to a doctor's list. Those patients
   have to describe their problem again. Their first description stays in their health
   record; the answers they had given are no longer shown:

   ```sql
   update symptom_submission set status = 'discarded', updated_at = now()
   where status = 'in_progress' and questions is not null;
   ```

4. Start the older release.

There the answer to an own question stands under the name `own_1` in place of the
question. A sent report is not changed by it, and the newer release shows the question
again. A finished report that is not sent yet is different: when the patient changes an
answer in the older release, the answers to own questions leave the report, and only the
patient's own words still hold them.

## Environment variables

In production the server refuses to start, and a Vercel production build fails,
unless all of these hold (previews are not checked):

- `SESSION_SECRET` and `PHONE_ENCRYPTION_KEY` are each 32 characters or more.
- `DATABASE_URL` is set. A hosted database needs `DATABASE_CA_CERT`, or an
  `sslmode` that still verifies the certificate.
- `APP_ORIGIN` is set, unless Vercel supplies the address.
- `COOKIE_SECURE` is not `0` on Vercel.

In demo mode the `DEMO_*` values are the ones checked, and the real
`DATABASE_URL` still has to verify, because the build migrates it.

On Vercel, leave "Automatically expose System Environment Variables" on: without
`VERCEL` and `VERCEL_ENV` the build check and the migration are skipped.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `APP_ORIGIN` | Yes in production | The address browsers type. State-changing requests from other origins are refused; unset in production, all of them are (fails closed). |
| `SESSION_SECRET` | Yes in production | 32+ random characters; keys the stored IP and user-agent hashes. Production refuses to hash without it. Outside production it falls back to the public constant `dev-only`. |
| `PHONE_ENCRYPTION_KEY` | Yes | 32+ characters; encrypts names, contacts, clinical text and stored verification documents, and finds an account at sign-in. Never change it: old rows could not be read and nobody could sign in. |
| `DATA_MODE` | No | `real` (default when unset) or `demo`. Any other value stops the site. On Vercel it is set by `scripts/data-mode.sh`, not by hand. |
| `DEMO_DATABASE_URL`, `DEMO_PHONE_ENCRYPTION_KEY`, `DEMO_SESSION_SECRET` | Only for demo mode | The demo database and its own two secrets. All three are needed when `DATA_MODE=demo`. See "Demo data on the live site". |
| `DEMO_CALL_ANYTIME` | Never with real data | `1` opens the call and the notes of a demo visit as soon as it is booked and paid, so a tester need not wait for its time ([0024](./adr/0024-a-demo-may-open-calls-at-any-time.md)). Production with real data refuses to start with it. |
| `COOKIE_SECURE` | No | `0` only when serving production over plain HTTP. |
| `LLM_PROVIDER` | No | `fake` (default), `anthropic`, `groq`, `ollama`, or a failover list. With its `*_API_KEY`. Production refuses `anthropic`, because the consent text does not name it (ADR 0021). `groq` also puts the patient's words into English for the doctor; without it the doctor reads the original. |
| `VERIFICATION_DELIVERY` | No | Off when unset or `off`; any other unknown value stops the build. `screen` asks every new patient for a 6-digit code and shows that code on the verify page, for testing only. A real e-mail or SMS sender is not built yet. |
| `PAYMENT_PROVIDER` | No | Off when unset or `off`; any other unknown value stops the build. `fake` turns on the demo payment page after the patient sends their answers; no money moves and no card is asked for. Turn it off before real patients use the site. Only appointments booked while it is on need paying for. One that is not paid within 15 minutes can be taken by another patient; turning this on again applies that to older unpaid ones at once ([0022](./adr/0022-an-unpaid-visit-keeps-its-time-for-15-minutes.md)). |
| `CONSULTATION_FEE_MINOR`, `PAYMENT_CURRENCY` | No | Used only with payment on. One fee for every doctor, in minor units (default 200000 = 2,000.00 PKR). |
| `SPEECH_PROVIDER` | No | `fake` (default), `azure` (`AZURE_SPEECH_KEY` and `AZURE_SPEECH_ENDPOINT`), `groq` (`GROQ_API_KEY`), `elevenlabs` (`ELEVENLABS_API_KEY`) or `local` (`VOICE_SIDECAR_URL`, see `voice/README.md`). Only `azure`, with an endpoint of the form `https://REGION.api.cognitive.microsoft.com`, also reads the questions aloud. `fake`, when it is set and not only the default, shows the same controls but plays about four seconds of silence, for development and tests. Otherwise the page shows no controls for that. Production refuses `elevenlabs`, because the consent text does not name it (ADR 0021). |
| `CLOUDFLARE_TURN_KEY_ID`, `CLOUDFLARE_TURN_API_TOKEN` | a relay is needed for real use | Video calls through Cloudflare's relay when both networks refuse a direct path. Each person who joins gets a login that ends after two hours. With these, `TURN_URLS` is not used. |
| `TURN_URLS`, `TURN_SECRET` | instead of Cloudflare | The same with a TURN server of your own that shares the secret (coturn: `use-auth-secret`). |
| `STUN_URLS` | no | Lets two browsers find a direct path. It needs no account (`stun:stun.cloudflare.com:3478`), and alone it connects many networks, not all. Cloudflare's relay brings its own. |
| `DATABASE_CA_CERT` | Yes in production | PEM text of the database provider's CA, used to verify the certificate. Production refuses a hosted database without it. A `sslmode=` in the URL wins: the variable is then neither required nor used. |
| `DATABASE_POOL_MAX` | No | Connections per instance. Default 3 on Vercel, 10 elsewhere. |

Cameras and microphones work only over HTTPS or on `localhost`.

Commands run from your own machine (`admin:create`, `db:seed`, `db:migrate`) do not
run as production, so they do not insist on the certificate. Set `DATABASE_CA_CERT`
for them too when the database is hosted.

## The previous Arch server

`scripts/deploy.sh` refuses to run unless `CONFIRM_SRS_MIGRATION=yes`, because
it applies migration `0011_srs_mvp.sql`. That moves every table of the previous
product into the `legacy_mvp` schema and creates new, empty ones. The old data is
kept but the old app can no longer read it, and there is no automatic way back.
Take a `pg_dump` first. The code of the previous product is at the git tag
`legacy-mvp`.

At the same time on the server:

- `systemctl disable --now healthflow-retention.timer`: its route is gone.
- Add the variables above to `/srv/healthflow/.env`.
- Create the administrator with `npm run admin:create`.
- Never run `npm run db:seed` or `npm run db:reset` there.

## The previous single server

See [ADR-0007](./adr/0007-single-server-production.md): `healthflow.service`
runs `npm run start -- -p 3055` from `/srv/healthflow`, PostgreSQL 18 on the same
box, daily `pg_dump` backups (`healthflow-backup.timer`) pulled off the box by
`scripts/pull-backups.sh`.

## Network watchdog (the server comes back online after a reboot)

The demo server has no network cable plugged into `eno1`; it connects through a USB
Wi-Fi adapter (`wlp0s20f0u8`). After one reboot that adapter did not get online, so
neither Tailscale nor the site could be reached until someone fixed it at the machine.

- `scripts/healthflow-net-watchdog.sh` runs every minute (and 45 s after boot) from
  `healthflow-net-watchdog.timer`. Offline check 1 waits; check 2 turns the Wi-Fi radio
  on and brings up each saved Wi-Fi profile and the Ethernet device; check 4 restarts
  NetworkManager (then every 10th check). Once online it makes sure `tailscaled` runs.
- Install: `bash scripts/install-network-watchdog.sh` from your own terminal (sudo asks
  for the server password once). Logs: `journalctl -t healthflow-net-watchdog`.
- Test the logic without touching a network: `bash scripts/test-net-watchdog.sh`.
- Best fix: also plug a network cable into the router and `eno1`.

## HTTPS and the microphone (why the site is served over Tailscale HTTPS)

Browsers only allow microphone access on a *secure context*: HTTPS, or `localhost`. The
plain `http://100.94.197.13:3055` address is not one (`window.isSecureContext` is false and
`navigator.mediaDevices` is undefined), so tapping the microphone showed "Voice is
unavailable" even though the voice service itself was healthy.

- The server is published over HTTPS with Tailscale (one-time, needs the server password):
  enable **HTTPS Certificates** at login.tailscale.com/admin/dns, then on the server
  `sudo tailscale serve --bg 3055`. Address: `https://ayyan.taild74aa8.ts.net`. Turn it
  off with `tailscale serve --https=443 off`.
- `APP_ORIGIN` accepts a comma-separated list; any listed entry passes the same-origin check
  on writes. The
  server uses `APP_ORIGIN=https://ayyan.taild74aa8.ts.net,http://100.94.197.13:3055`, so the
  old plain-HTTP link still signs in; only the HTTPS one has a working microphone and camera.
- Verified in a browser with a fake microphone over HTTPS: secure context true, recording
  starts, the clip is sent to `/transcribe` and returns 200.
