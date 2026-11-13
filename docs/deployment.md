# Deployment notes — environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `APP_ORIGIN` | Yes in production | Absolute origin of the deployed app (`https://clinic.example`). Invite links are built from it, and mutating routes refuse cross-origin requests against it. Unset in production, mutation requests from any origin are **refused** (fails closed); development stays permissive for local testing on loopback. The old `http://127.0.0.1:3000` fallback would mint dead invite links if it ever shipped unset, so never rely on it. |
| `COOKIE_SECURE` | No | Forces the `Secure` attribute on the session cookie. By default the cookie is `Secure` in production and plain in development; set `COOKIE_SECURE=0` to opt a production environment out (e.g. serving over plain HTTP before TLS exists). The `__Host-` cookie prefix follows the same flag (`sessionCookieName()` ⇔ `sessionCookieSecure()`), because browsers reject a `__Host-` cookie that is not `Secure` — so an HTTP production gets a plain `hf_session` name and still signs in. |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Drizzle. |
| `CRON_SECRET` | Yes in production | Bearer secret for `GET /api/cron/retention`. The route returns 503 without it (fails closed), 401 on a wrong token. |

## Provider selection

| Variable | Values | Purpose |
| --- | --- | --- |
| `LLM_PROVIDER` | `fake` (default) \| `anthropic` \| `groq` \| ordered list (`anthropic,groq`) | Turns transcripts into report slots. `fake` is deterministic and offline; the real providers require their `*_API_KEY`, otherwise startup throws. A comma-separated list is tried in order (`FallbackLlmProvider`) so one vendor outage does not drop a turn to the bank fallback; the bank fallback still applies when the whole chain fails. |
| `SPEECH_PROVIDER` | `fake` (default) \| `elevenlabs` | Realtime stt/tts; needs `ELEVENLABS_API_KEY` and `ELEVENLABS_TTS_VOICE_ID`. |
| `GROQ_MODEL`, `ANTHROPIC_MODEL`, `ELEVENLABS_TTS_MODEL` | — | Model overrides; defaults are pinned in `.env.example`. |

## Remaining bring-up tasks

1. **Retention scheduler** — `runRetention` runs, and the route guarding it is
   tested (`src/lib/server/tests/retention.test.ts`: 503 without
   `CRON_SECRET`, 401 on a wrong/missing bearer, 200 + `retention_run` row +
   `retention.run` audit event with the correct one). Something still has to
   call it daily:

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
     (`cron: '45 3 * * *'`) whose step curls the URL with `CRON_SECRET` from
     the repository secrets. The repo currently has no workflows directory;
     add one when the app is deployed.

   The guard chain is also proven live against a running server: no
   authorization header → 401, wrong bearer → 401, correct bearer → 200 with
   the retention counters in the JSON body.

2. **Real-device voice verification** — the speech client is tested against
   mocks; before the pilot, verify ElevenLabs realtime stt/tts on real phones
   for `en`, `ur` and `roman_ur` (Pashto is additionally gated on its content
   review — see `bank-meta.ts`).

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
- Production deployments should run behind TLS and keep `Secure` enabled.
