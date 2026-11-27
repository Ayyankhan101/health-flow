# Deployment notes — environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `APP_ORIGIN` | Yes in production | Absolute origin of the deployed app (`https://clinic.example`). Invite links are built from it, and mutating routes refuse cross-origin requests against it. Unset in production, mutation requests from any origin are **refused** (fails closed); development stays permissive for local testing on loopback. The old `http://127.0.0.1:3000` fallback would mint dead invite links if it ever shipped unset, so never rely on it. The address must match what a browser actually types — production is `http://100.94.197.13:3055`. |
| `COOKIE_SECURE` | No | Forces the `Secure` attribute on the session cookie. By default the cookie is `Secure` in production and plain in development; set `COOKIE_SECURE=0` to opt a production environment out (e.g. serving over plain HTTP before TLS exists). The `__Host-` cookie prefix follows the same flag (`sessionCookieName()` ⇔ `sessionCookieSecure()`), because browsers reject a `__Host-` cookie that is not `Secure` — so an HTTP production gets a plain `hf_session` name and still signs in. |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Drizzle. |
| `SESSION_SECRET` | Yes in production | 32+ random characters. Keys the HMAC of stored IP and user-agent hashes (`hashWithSessionSecret` in `src/lib/crypto.ts`). Unset, it falls back to the public constant `dev-only`, which makes those hashes guessable: always set it. |
| `PHONE_ENCRYPTION_KEY` | Yes | 32+ characters. Encrypts patient phone numbers at rest; any phone read or write throws without it. |
| `PATIENT_ACCOUNTS` | No | Unset = patient accounts are off (ADR-0009): `/patient/*` and `/pay/*` answer 404, `/api/patient/*` answers 404, and no page links to patient sign-in. `on` (exact value) turns the account path back on. |
| `PATIENT_EMAIL_VERIFICATION` | No | Unset = required (default): signup sends a 6-digit code through the notify package. `off` (exact value) verifies the account at signup, skips the code and signs the patient straight in; audit event `patient.email_verification_skipped`. Use it only while no real e-mail sender exists (the sender is a fake). |
| `CRON_SECRET` | Yes in production | Bearer secret for `GET /api/cron/retention`. The route returns 503 without it in the environment (fails closed), 401 on a wrong/missing bearer. |

## Provider selection

| Variable | Values | Purpose |
| --- | --- | --- |
| `LLM_PROVIDER` | `fake` (default) \| `anthropic` \| `groq` \| `ollama` \| ordered list (`anthropic,groq`) | Turns transcripts into report slots. `fake` is deterministic and offline; the real providers require their `*_API_KEY`, otherwise startup throws. A comma-separated list is tried in order (`FallbackLlmProvider`) so one vendor outage does not drop a turn to the bank fallback; the bank fallback still applies when the whole chain fails. The demo server runs `groq,ollama` (cloud model first for accuracy, local model as backup); `ollama` alone keeps every word on the server but is less accurate. |
| `SPEECH_PROVIDER` | `fake` (default) \| `elevenlabs` \| `local` | `elevenlabs`: realtime stt/tts; needs `ELEVENLABS_API_KEY` and `ELEVENLABS_TTS_VOICE_ID`. `local`: recorded clip sent to the `voice/` sidecar (auto-detects English, Urdu, Pashto); needs `VOICE_SIDECAR_URL` (e.g. `http://127.0.0.1:8090`), otherwise startup throws. See `voice/README.md`. |
| `OLLAMA_URL`, `OLLAMA_MODEL` | defaults `http://127.0.0.1:11434`, `qwen2.5:3b` | Used only when `LLM_PROVIDER` includes `ollama`: the local extraction brain. It extracts slot values; it never writes text a patient sees. |
| `GROQ_MODEL`, `ANTHROPIC_MODEL`, `ELEVENLABS_TTS_MODEL` | — | Model overrides; defaults are pinned in `.env.example`. |

## Current production shape (Arch server)

See [ADR-0007](./adr/0007-single-server-production.md) for the decision record.

- **App**: `healthflow.service` → `npm run start -- -p 3055`, runs as user
  `ayyan` from `/srv/healthflow`, `After=postgresql.service`,
  `Restart=on-failure`. Deploy with `scripts/deploy.sh` (rsync with excludes —
  `node_modules`, `.env`, `.next`, test output, `pics/`, `screenshots/`,
  `tsconfig.tsbuildinfo` — then `npm ci`, build, migrate, restart, health
  check). The restart uses a scoped sudoers rule so it needs no password:
  `ayyan ALL=(root) NOPASSWD: /usr/bin/systemctl restart healthflow.service,
  /usr/bin/systemctl status healthflow.service` in `/etc/sudoers.d/healthflow`.
- **Database**: PostgreSQL 18 on the same box (`/var/lib/postgres/data`),
  `listen_addresses` loopback only; socket auth is `peer`, loopback TCP is
  `scram-sha-256` (hardened from initdb's default `trust`; password stored
  as a scram hash).
- **Timers**: `healthflow-retention.timer` (daily 03:45) and
  `healthflow-backup.timer` (daily 03:15, `pg_dump -Fc` to
  `/var/backups/healthflow`, rotated after 14 days).
- **Off-box copy**: this Mac pulls the dumps daily at 06:00 via the launchd
  agent `com.healthflow.backup-pull` running `scripts/pull-backups.sh` into
  `~/HealthflowBackups/` (14-day rotation). The server drops its copies
  after 14 days, so a window exists only if the Mac is off for that long.
- **Secrets**: generated on the server into `/srv/healthflow/.env` (mode 600);
  the retention bearer also lives in `/etc/healthflow/retention.env` (root
  only). Nothing secret is committed.

## Retention scheduler (installed in production)

`runRetention` runs, and the route guarding it is tested
(`src/lib/server/tests/retention.test.ts`: 503 when `CRON_SECRET` is missing
from the environment, 401 on a wrong/missing bearer, 200 + `retention_run`
row + `retention.run` audit event with the correct one). Something has to call
it daily. **Production (the Arch server) uses the systemd timer below —
installed and verified live** (`systemctl start healthflow-retention.service`
→ 200 with the retention counters in the JSON body). The guard chain against
the running server: no authorization header → 401, wrong bearer → 401,
correct bearer → 200. The other options below remain for other hosts.

- **Linux server with systemd** (the current production shape): a oneshot
  service plus a daily timer — secrets live in an `EnvironmentFile` under
  `/etc/healthflow/`, never in a committed file:

  ```ini
  # /etc/systemd/system/healthflow-retention.service
  [Unit]
  Description=Healthflow retention sweep

  [Service]
  Type=oneshot
  EnvironmentFile=/etc/healthflow/retention.env
  ExecStart=/usr/bin/curl -fsS -H "Authorization: Bearer ${CRON_SECRET}" http://127.0.0.1:3055/api/cron/retention
  ```

  ```ini
  # /etc/systemd/system/healthflow-retention.timer
  [Unit]
  Description=Daily Healthflow retention sweep

  [Timer]
  OnCalendar=*-*-* 03:45:00
  Persistent=true

  [Install]
  WantedBy=timers.target
  ```

  ```sh
  systemctl enable --now healthflow-retention.timer
  ```

- **Any host with cron** (Linux server, macOS pilot laptop):

  ```cron
  45 3 * * *  curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://clinic.example/api/cron/retention
  ```

- **macOS launchd user agent** — save as
  `~/Library/LaunchAgents/com.healthflow.retention.plist` (fill in the two
  placeholders; `CRON_SECRET` can be read from a `EnvironmentVariables`
  entry or a wrapper script, never from a committed file):

  ```xml
  <?xml version="1.0" encoding="UTF-8"?>
  <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
  <plist version="1.0">
  <dict>
    <key>Label</key><string>com.healthflow.retention</string>
    <key>ProgramArguments</key>
    <array>
      <string>/usr/bin/curl</string><string>-fsS</string>
      <string>-H</string><string>Authorization: Bearer YOUR_CRON_SECRET</string>
      <string>https://clinic.example/api/cron/retention</string>
    </array>
    <key>StartCalendarInterval</key>
    <dict><key>Hour</key><integer>3</integer><key>Minute</key><integer>45</integer></dict>
    <key>StandardErrorPath</key><string>/tmp/healthflow-retention.log</string>
  </dict>
  </plist>
  ```

  ```sh
  launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.healthflow.retention.plist
  ```

- **CI scheduler** (no host to manage): a scheduled GitHub Actions job
  (`cron: '45 3 * * *'`) added to the existing CI workflow, whose step curls
  the URL with `CRON_SECRET` from the repository secrets.

## Real-device voice verification (pending)

The speech client is tested against mocks; before the pilot, verify
ElevenLabs realtime stt/tts on real phones for `en`, `ur` and `roman_ur`
(Pashto is additionally gated on its content review — see `bank-meta.ts`).
Production currently runs `SPEECH_PROVIDER=fake`.

## Session cookie hardening checklist

- `httpOnly` + `SameSite=Lax` always on; `Secure` default-on in production (see above).
- `__Host-hf_session` whenever the cookie is `Secure` (`sessionCookieName()` ⇔
  `sessionCookieSecure()`): the prefix enforces `Secure`, `path=/` and no
  `Domain`. Development and `COOKIE_SECURE=0` HTTP production keep the plain
  name — the prefix never ships on a cookie browsers would reject.
- **Session rotation**: `requireDoctorApi` re-issues the session token once it
  is past half its 12-hour lifetime (`rotateSessionIfDue`) and appends an
  `auth.session_rotated` audit event; the superseded token stops working
  immediately.
- Sessions are hashed (`hashToken`) before storage and revoked on sign-out.
- Production currently runs behind Tailscale over plain HTTP with `Secure`
  off; moving to TLS means putting a reverse proxy in front, setting
  `APP_ORIGIN=https://…` and flipping `COOKIE_SECURE` back on.


## Demo data and cleanup (read before touching the server database)

- **Never run `npm run db:seed` or `npm run db:reset` on the server.** `db:seed`
  truncates every table, including the append-only audit log.
- `npm run db:seed-demo` (`scripts/seed-demo.ts`) is the safe way to fill a demo
  server: it only adds rows (4 more doctors, 15 patients, 15 appointments in every
  state, with believable interviews and reports built through the real engine) and
  skips itself when `dr.hira@bashir.clinic` already exists. On the server:
  `cd /srv/healthflow && npx tsx scripts/seed-demo.ts`.
- `bash scripts/cleanup-test-data.sh dry-run|apply` removes automated-test and probe
  rows (patients named `E2E …`, `Journey…`, `Probe …`, `Voice Probe …`, their
  `@example.test` accounts, and leftover test bookings). `apply` takes a gzip'd
  `pg_dump` into the server's home directory first. The audit log is never touched.
- New demo doctor logins (same demo password): `dr.hira@`, `dr.zain@`, `dr.maryam@`,
  `dr.farah@bashir.clinic`.
- `bash scripts/reset-server-demo.sh` resets the server to a fresh demo state: it takes
  a `pg_dump` into the server's home first, clears patients, doctors, appointments,
  interviews, reports, payments and logins, reloads the base and extra demo data, and
  prints row counts. It runs the seed with `SEED_KEEP_AUDIT=1`, which **keeps the
  append-only audit log and the clinic row** (audit_event has a foreign key to
  clinic, so truncating or deleting the clinic would wipe or blank the log) and
  `SEED_KEEP_ACCOUNTS` (default `ayyan9466@gmail.com`) to keep those patient logins.
  Without `SEED_KEEP_AUDIT=1`, `scripts/seed.ts` truncates everything: local only.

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
- `APP_ORIGIN` accepts a comma-separated list; the first entry is the one invite and report
  links are built from, and any listed entry passes the same-origin check on writes. The
  server uses `APP_ORIGIN=https://ayyan.taild74aa8.ts.net,http://100.94.197.13:3055`, so the
  old plain-HTTP link still signs in; only the HTTPS one has a working microphone.
- Verified in a browser with a fake microphone over HTTPS: secure context true, recording
  starts, the clip is sent to `/transcribe` and returns 200.
