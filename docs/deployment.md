# Deployment notes

## Vercel + Supabase (for testing)

Use test data only. Translations, intake wording and consent text are not yet
reviewed, and this setup has no backups configured.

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
   | `PHONE_ENCRYPTION_KEY` | a second `openssl rand -hex 32`, kept safe |
   | `LLM_PROVIDER` | `fake` (or a real provider with its key) |
   | `SPEECH_PROVIDER` | `fake` (or `elevenlabs` with its key) |

   `APP_ORIGIN` is only needed for a custom domain; Vercel's own addresses are
   accepted automatically.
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
- Video calls need `TURN_URLS` on many mobile and office networks.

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
use `SPEECH_PROVIDER=elevenlabs` with `ELEVENLABS_API_KEY`.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `APP_ORIGIN` | Yes in production | The address browsers type. State-changing requests from other origins are refused; unset in production, all of them are (fails closed). |
| `SESSION_SECRET` | Yes in production | 32+ random characters; keys the stored IP and user-agent hashes. Unset, it falls back to the public constant `dev-only`: always set it. |
| `PHONE_ENCRYPTION_KEY` | Yes | 32+ characters; encrypts stored verification documents. Keep the old value or old ciphertext cannot be read. |
| `COOKIE_SECURE` | No | `0` only when serving production over plain HTTP. |
| `LLM_PROVIDER` | No | `fake` (default), `anthropic`, `groq`, `ollama`, or a failover list. With its `*_API_KEY`. |
| `VERIFICATION_DELIVERY` | No | `screen` (default): the 6-digit code is shown on the verify page, for testing. A real e-mail or SMS sender is not built yet. |
| `PAYMENT_PROVIDER` | No | `fake` (default): a simulated pay button, no money moves. |
| `CONSULTATION_FEE_MINOR`, `PAYMENT_CURRENCY` | No | One fee for every doctor, in minor units (default 200000 = 2,000.00 PKR). |
| `SPEECH_PROVIDER` | No | `fake` (default), `elevenlabs` (`ELEVENLABS_API_KEY`) or `local` (`VOICE_SIDECAR_URL`, see `voice/README.md`). |
| `STUN_URLS`, `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | TURN for real use | Video calls. Without TURN a call connects only when both networks allow a direct path. |

Cameras and microphones work only over HTTPS or on `localhost`.
| `DATABASE_CA_CERT` | No | PEM text of the database provider's CA. With it the certificate is verified; without it a hosted connection is encrypted but not verified. |
| `DATABASE_POOL_MAX` | No | Connections per instance. Default 3 on Vercel, 10 elsewhere. |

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
