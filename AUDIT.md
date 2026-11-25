# Audit — Healthflow pilot (2026-10-24)

Scope: the objective in `HEALTHFLOW(startup_idea).docx` checked against the code
(consent-before-recording, single-use/expiring tokens, clinic scoping, red-flag
enforcement, report honesty) plus `CONTEXT.md` and ADR-0003.

Verification run: `npm run check` (typecheck, boundary lint, 89 unit/flow tests →
pass) and `npm run e2e` (4 Playwright suites → pass), both on this tree.

## Invariants verified holding

- **No utterance without consent.** `submitTurn` refuses with `consent_required`
  before any write (tested: zero `utterance` rows on the refusal path).
  `grantConsent` records clinicId, sessionId, IP hash, UA hash, locale and
  `CONSENT_VERSION`; a second consent call only updates the locale and never
  duplicates the consent row.
- **Tokens are single-use and expiring.** Link consumption closes the invitation,
  past-expiry views return `expired`, the "read-only" path never resurrects a
  consumed link, and further turns after completion return `completed`.
- **Clinic scoping.** Every report path (`getReportView`, `reviewReport`,
  `correctReportItem`, metrics, dashboard) filters by the current doctor's
  clinicId, including through a joined appointment — no IDOR found. Tested:
  clinic B cannot see, review or correct clinic A's report.
- **Red flags are code, not prompt.** `chest_pain` emergency fires mid-turn,
  stops the interview, persists `redFlagEvent` + `redFlagRuleId` + an
  `interview.escalated` audit event, routes the patient to local emergency
  numbers (Rescue 1122, Edhi 115), and still builds a report carrying the
  patient's own complaint text with its source utterance.
- **Report honesty.** Unanswered items are `not_provided` with no invented
  values, inferences are labeled `unverified`, the diagnostic disclaimer is
  locale-aware and present, corrections keep `previousValue` + reason + audit.
- **Audit chain.** Hash-chained events, serialized by an advisory lock inside
  the insert transaction; chain verification passes over the seeded flow.## Findings

**Fixed 2026-10-24 (post-audit):**

1. **Quality aggregates went stale after a correction (logic, medium) — FIXED.**
   `correctReportItem` now recomputes the `reportTable.quality` snapshot inside
   the same transaction (`recomputeReportQuality`, A–F items only, mirroring the
   assembler), so the dashboard chips, report-header counts and pilot metrics
   stay accurate after corrections. Noted residual design choice: a corrected
   item counts as verified under the item-state semantics; naming a separate
   doctor-verified bucket is a future refinement, not a count bug.

2. **Red-flag fallback hardcoded "emergency" (minor) — FIXED.**
   `getReportView`'s degraded-path fallback now maps `ruleId` → severity via
   `RED_FLAG_RULES`, so urgent rules (high fever, persistent vomiting) report
   "urgent" even when the event row cannot be read.

3. **`isSameOrigin` failed open without `APP_ORIGIN` (minor) — FIXED.**
   Production requests with a `Origin` header are refused when `APP_ORIGIN` is
   unset; local development stays permissive. Pinned by unit tests.

5. **Session cookie hardening was opt-in (minor) — ADDRESSED.** `Secure` now
   defaults on in production (opt-out via `COOKIE_SECURE=0`); `COOKIE_SECURE`
   and `APP_ORIGIN` are documented in `docs/deployment.md` next to the warning
   about never shipping without `APP_ORIGIN`. `__Host-` prefixing and session
   rotation remain on the production checklist.

6. **Dead `consented` status entry and dead `openInvitationForSession` — REMOVED.**

**Open (accepted for pilot scale):**

7. **Per-IP login rate limiting — CLOSED 2026-10-24.** Login is now capped per
   IP (10/60s, unchanged) **and per normalised e-mail** (20/60s), so a
   distributed attack can no longer spread attempts thinly across IPs and
   padding/case cannot mint new e-mail buckets. The retention cron now also
   purges rate-limit windows older than a day (`rateLimitWindowsDeleted` is
   part of the retention result and its audit metadata), so the `rate_limit`
   table no longer grows unboundedly. Both pinned by
   `src/lib/server/tests/rate-limit.test.ts`.

## Suite health

- `npm run check` — pass (typecheck, boundary lint, 89 tests).
- `npm run e2e` — pass (clinic sign-in, link issuance, patient consent + full
  interview, red-flag escalation loop).
- No failing or skipped checks; nothing was suppressed to get here.

## Bottom line

Post-fix suite health: `npm run check` (typecheck, boundary lint, 100 tests —
test files now run serially against the shared Postgres) and `npm run e2e`
(4 suites) both pass. A `review:sheet` npm script generates
`docs/protocol-review-<bankVersion>.md`, the printable clinician sign-off sheet
covering every red-flag rule, question, label and patient-copy string across
the four locales; the clinician-review sign-offs and the remaining production
bring-up items (real LLM provider, real-device voice, retention scheduler,
`__Host-`/session rotation) are still human/config tasks.

No security invariant from the objective is broken. Findings 1–3 and 5–7 are
fixed with tests; the remaining launch work is the clinician sign-offs (all 10
red-flag rules and all four locales still require a named reviewer in
`bank-meta.ts` — the review sheet above is the instrument for that) and the
deployment items (real LLM provider, retention scheduler, `__Host-`/session
rotation).

**Update 2026-10-25:**

- **`__Host-` cookie prefix and session rotation — IMPLEMENTED.** Production
  sessions use `__Host-hf_session` (`sessionCookieName()`); `requireDoctorApi`
  re-issues the token once the session passes half its 12-hour lifetime
  (`rotateSessionIfDue`), revoking the superseded token and appending an
  `auth.session_rotated` audit event. Pinned by
  `src/lib/server/tests/auth-session.test.ts` (5 tests).
- **README added** — documents the one command from ADR-0005 that starts the
  local cluster (that documented obligation previously had no file to live in).
- **Deployment config documented** — `CRON_SECRET` (added to `.env.example`),
  the retention crontab, and provider selection are in `docs/deployment.md`.
- **Still human/open:** Pashto native-speaker content review (en/ur/roman_ur
  have a named reviewer in `bank-meta.ts`; the `note` now says exactly that),
  real-device voice verification, one retention-scheduler crontab installed in
  production, and real LLM/speech provider keys at deploy time — all config or
  review tasks, no code remains.

**Update 2026-10-25 (second pass):**

- **Stop → completion record — FIXED (two real defects).** (a) A session left
  with no eligible question refused with a bare `completed` forever while
  staying `in_progress`: it now completes for real (row + invitation consumed
  + report assembled + `interview.completed` audit), pinned by the
  `completion record` suite in `interview-flow.test.ts`. (b) The stop
  response's view said `completed` while the row said `abandoned`, so the
  patient saw "report is ready" after pressing stop — the view now mirrors
  the row, and the interview screen finally has a Stop control with a
  confirmation (the `intent: "stop"` path existed but nothing rendered it).
- **Patient status screen — ADDED.** Reopening a finished link (completed,
  escalated, stopped) now shows what actually happened — delivery to doctor
  and clinic, the stop state, or the emergency numbers — instead of one dead
  closed screen (`src/app/i/[token]/page.tsx`).
- **Retention cron — GUARDS TESTED LIVE AND UNIT-TESTED.**
  `src/lib/server/tests/retention.test.ts` covers 503/401/200 and asserts no
  `retention_run` row on refusals plus a `retention.run` audit event on
  success; proven live against the dev server (401 / 401 / 200 with counters).
  `docs/deployment.md` now carries crontab, launchd and CI scheduler options.
- **LLM failover — ADDED.** `LLM_PROVIDER` accepts an ordered comma list
  (`anthropic,groq` → `FallbackLlmProvider`); the caller's deterministic
  fallback still applies when the chain fails. 8 tests in
  `src/packages/llm/tests/chain.test.ts`.
- **Plan status written down:** `docs/status-vs-plan-2026-10-25.md` (plan vs
  code) and `docs/module-1-scope.md` (decisions, reusable assets and the
  readiness gate for Module 1).
- Suite after this pass: `npm run check` green — 138 unit tests across 20
  files; `npm run e2e` green — 5 tests. New patient-UI strings (voice gate,
  stop, status) are marked ⚠️ NOT reviewed on the regenerated sign-off sheet;
  `CONTENT_REVIEW.note` names them as outside the existing sign-off.

**Update 2026-10-26:**

- **First-run tours — ADDED, then hardened.** A one-time dashboard tour for
  new doctors and a three-step patient intro, both remembered per doctor /
  browser. The tour veil initially inherited its container's `backdrop-blur`
  and never covered the page; it now portals to `document.body`, and the e2e
  suite dismisses it before interacting (`dismissDoctorTour` in
  `e2e/helpers.ts`). Pinned by the tour and intro tests in `clinic.spec.ts` /
  `patient.spec.ts`.
- **UI screenshot walkthrough — ADDED.** `pics/` carries 27 shots covering
  every window end to end — landing, login, tour steps, pilot metrics,
  appointment creation + detail, patient entry/intro/consent/interview,
  completion/status, emergency escalation, report + correction + reviewed
  state, and the clinic's red-flag report. `capture-pics.mjs` regenerates the
  whole set in one pass (it assumes a first-run doctor, so the tour flag is
  cleared in the database before each capture).
- Suite now: `npm run check` green — **147 unit tests** across 22 files;
  `npm run e2e` green — **7 tests**.


**Update 2026-11-25 (UI pass and code-vs-plan audit):**

Baseline before any edit: `npm run check` green (267 unit tests, 35 files),
`npm run e2e` green (21 tests, local target only). After: 267 unit tests in 36
files, 44 e2e tests (21 existing + 23 new in `e2e/responsive.spec.ts`), boundary
lint clean.

*Verified holding (static read plus existing tests):*

- **Consent invariant.** `interviews.ts` has exactly one `insert(utterance)`
  (line ~573). It runs after the `consent_required` check (~518), in the same
  transaction, under the per-session advisory lock.
- **Route guards.** Every `src/app/api/**` mutating route checks `isSameOrigin`.
  Every doctor/patient route calls `requireDoctorApi` / `requirePatientApi`.
  Every credential, OTP and interview POST is rate limited: interview routes per
  token, doctor and patient login per IP and per e-mail, signup/verify/resend per
  IP and e-mail on the OTP scope. The two logout routes and the authenticated
  patient/clinic POSTs (bookings, drafts, payments, meeting, corrections) have
  no rate limit; they sit behind a session and same-origin check.
- **Clinic scoping on new routes.** `setMeetingUrl` updates only rows matching the
  doctor's `clinicId`, accepts http(s) URLs only and writes an audit event.

*Fixed in this pass:*

- **ADR-0004 overstated the guardrail.** `isSafePatientMessage` has no runtime
  caller; patients only ever see bank questions and fixed copy. The ADR now says
  it is a build-time lint (bank test), with the rule for any future model-written
  patient text.
- **Docs out of date with code.** `healthflow-workflow-guide.md` said patients never
  have accounts (ADR-0008 says they do); `deployment.md` omitted
  `SPEECH_PROVIDER=local`, `ollama`, `VOICE_SIDECAR_URL`, `OLLAMA_*`,
  `SESSION_SECRET`, `PHONE_ENCRYPTION_KEY`; `PRODUCT.md` had stale "lands next"
  and test counts.
- **Dead config.** `INVITE_SECRET` was in `.env.example` but nothing reads it
  (tokens are hashed with SHA-256, see ADR-0003): removed.
- **Unreadable patient text.** The interview footer demo note was `stone-300`
  (light) / `stone-600` (dark); the ~21 other light-mode `stone-400` text sites
  moved to `stone-600`.

*Open, not changed (needs a decision or server access):*

1. **`SESSION_SECRET` falls back to the public constant `dev-only`**
   (`src/lib/crypto.ts`, `hashWithSessionSecret`). ACCEPTED by the owner
   (2026-11-25). Also checked: the server `.env` does have `SESSION_SECRET` set.
2. **Demo password is committed in docs** (`Healthflow-Pilot-2026`). ACCEPTED:
   the owner confirms it is demo-only.
3. **`healthflow-workflow-guide.pdf`**: deleted and regenerated from the `.md`
   (cover, TOC, 4 diagrams, 16 pages). DONE.
4. **Voice sidecar's Python environment was missing from disk. FIXED 2026-11-25.**
   An earlier `scripts/deploy.sh` `rsync --delete` had removed
   `/srv/healthflow/.venv-voice` while the sidecar kept running from memory.
   `deploy.sh` now excludes `.venv-voice`. The venv was rebuilt per
   `voice/README.md` (CPU-only torch 2.15, 1.6 GB) and proven by starting a second
   copy on port 8091: both models loaded and `/transcribe` returned 200 for a
   generated clip. The test copy was stopped. The live sidecar on 8090 was not
   restarted and still runs the old in-memory process; its next restart or a
   server reboot will use the rebuilt venv (start command in `voice/README.md`;
   it is still a manual `nohup`, so it does not come back by itself after a reboot).
4b. **Production posture, ACCEPTED by the owner:** plain HTTP with
   `COOKIE_SECURE=0`, no MFA, fake e-mail sender and payments, voice sidecar
   started by hand with `nohup` (dies on reboot), clinician sign-offs and Pashto
   review outstanding (`bank-meta.ts`). Server env at audit time:
   `SPEECH_PROVIDER=local`, `LLM_PROVIDER=ollama,groq`.
5. **Guardrail term list** contains bare "infection" and "ulcer", which could
   over-block if it is ever wired in.
6. **`docs/status-vs-plan-2026-10-25.md`** (147 tests, "guardrails" enforced in
   prompt) predates the patient, payment, meeting and voice work. Rewrite it.
7. **Large files:** `PatientInterview.tsx` (~830 lines, five fetches),
   `interviews.ts` (~830), `src/app/page.tsx` (~870).

*UI pass (opencode stopped after capturing baseline shots):*

- Shared primitives: `Alert`, `Badge` (sizes `sm`/`md`, `green` tone), one `Wordmark`
  (size, tone, `iconOnly`), `hf-btn-sm`, `hf-btn-block`, radius tokens,
  `:focus-visible` rings, RTL-safe `hf-label`, safe-area insets. Class builders
  live in `src/components/ui-styles.ts` with unit tests.
- Adopted everywhere: 13 error banners to `<Alert>` (the e2e suite selects
  `p[role="alert"]`, kept), ~20 buttons to the size classes, ad-hoc chips to
  `<Badge>`, five inline wordmarks to `<Wordmark>`.
- Mobile: landing menu (no-JS `<details>`), stacked report and appointment rows,
  modals capped to the viewport with safe-area padding.
- Desktop: clinic shell `max-w-7xl`; two-column layouts from `lg` for the clinic
  dashboard, both report pages and the patient dashboard.
- Screenshots: `scripts/screenshots.ts` now covers 390, 768, 1280 and 1536 wide,
  light and dark (128 shots). `pics/before` / `pics/after` are git-ignored.

**Deployed 2026-11-25:** `scripts/deploy.sh` to the Arch server. Build ok, no
pending migrations, `healthflow.service` active and enabled. Checked over
`http://100.94.197.13:3055`: `/`, `/clinic/login`, `/patient/login`,
`/patient/signup`, `/i` and `/api/health` all 200; the new landing menu is in the
served HTML; the responsive e2e spec (23 tests, public pages only) passes against
the live URL; sidecar and Ollama answer 200 on the server.

**Update 2026-11-25 (second pass: demo signup, UI polish, full journey on the server):**

*Changes*

- **Doctors renamed** (seed, e2e, docs, live DB): Dr. Ayesha Khan to Dr. Sara Malik,
  Dr. Bashir Ahmed to Dr. Omar Siddiqui. Login emails (`*@bashir.clinic`) and the
  clinic name are unchanged. The review sign-off name in `bank-meta.ts` followed the
  rename (same fictional person), so that record is a demo name, not a real sign-off.
- **Signup without an e-mailed code.** The only e-mail sender is a fake, so the code
  never arrived. New switch `PATIENT_EMAIL_VERIFICATION=off` (exact value) verifies
  at signup, skips the code and signs the patient in; audit event
  `patient.email_verification_skipped`. Default stays "required". Set to `off` in the
  server `.env`. Real mail delivery would need a provider and key: not done.
- **Theme toggle on every page** (one floating button in the root layout, remembers
  the choice, first visit follows the OS).
- **UI polish:** page entrance, question glide, button spinners, loading skeletons,
  show/hide password, progress bar semantics, Ctrl/Cmd+Enter to send, empty-state
  call to action, desktop two-column layouts (earlier pass).
- **Fixed a usability gap:** once a report existed, the clinic dashboard row had no
  link to the appointment page, so the doctor could not reach the meeting-link form.
  The row now always offers "Appointment".

*Found by using it as a patient on the live server, and fixed (all test-first)*

1. **Wrong value under a correct quote.** The server's small model copied an earlier
   answer into the wrong field (Allergies = "Some dizziness" under the quote "No
   allergies that I know of"), shown as verified. Now dropped.
2. **Answers recorded as "Not provided".** The model called "No long-term illness and
   no surgery" and "No, thank you" a skip. A skip the patient did not ask for is now
   treated as an answer and their own words are recorded verbatim. A blank or empty
   model value is also treated as no answer.
3. **Tapped buttons depended on the model.** A plain "Yes" sometimes failed. Choice
   buttons and scale numbers are now answered directly, without the model.
4. **Silent re-ask.** When the engine could not record an answer it asked the same
   question with an empty box and no explanation, and the message stayed on screen
   while the next answer was sent. Now a clear hint appears (four languages) and
   clears on the next send.

All four guards live in `src/packages/llm/lib/exact.ts` (`ExactAnswerLlmProvider`,
wraps whichever provider is configured).

*Voice (measured on the server)*

- Transcription is accurate ("i have had a headache for three days and i feel dizzy")
  but a 3-second clip took ~100 s, and the app gave up at 30 s. Cause: memory. The
  language-ID model and the speech model are ~1B parameters each (~7.3 GB of files)
  on a 7.5 GB box that also runs Ollama and Postgres, so swap was ~90% full and
  weights were paged in from disk on every call (a second call in the same process
  took 9 s).
- Fix in code: the app now sends the patient's chosen language as a hint and the
  sidecar no longer loads the language-ID model unless `VOICE_AUTODETECT=1`; the
  app's wait for a cold first clip is 120 s. Trade-off: no automatic detection when
  a patient speaks a different language than the one they picked.
- **Restarted and verified (owner ran `scripts/restart-voice.sh`):** swap fell from
  ~3.3 GB to 81 MB, and spoken clips through the app on the live server now take
  7.7 s (cold first clip) and 1.6-1.8 s warm, down from ~100 s. The text was accurate
  except for a drug name read from a synthetic voice ("paracetamol" heard as
  "parasetum all"); the patient reviews the transcript in the answer box before it
  is sent, which is the designed safeguard. The sidecar was a manual `nohup`
  process until `scripts/install-voice-service.sh` installs it as the systemd service
  `healthflow-voice` (starts on boot, restarts on failure); `scripts/restart-voice.sh`
  remains for a hand restart.
- A real-device microphone check in each language is still outstanding.

*Test data left on the live server by this testing:* a few `journey-<timestamp>`
and `e2e-patient-*` accounts, "Journey…" / "AI Probe" / "Voice Probe" appointments.
Harmless; `npm run db:reset` is NOT safe on the server without re-seeding.

*New tests:* signup switch (4), LLM guards (17), language hint (3), plus
`e2e/journey.spec.ts` (runs only with `E2E_JOURNEY=1`; writes real data) and
`e2e/responsive.spec.ts`. Totals: 291 unit tests, 44 browser tests (+2 journey).

**Update 2026-11-25 (theme button on phones; stale production CSS):**

- The floating theme button now sits higher on phones (about 5rem off the bottom,
  slightly smaller; unchanged on desktop). New check in `e2e/responsive.spec.ts`.
- **Deploy bug found while doing it:** a change that only touched Tailwind class
  names in a component did not reach the server. The production build reused the
  cached stylesheet (same file hash across deploys), so the new classes were in the
  HTML but had no CSS, and on phones the button rendered below the screen. The dev
  server hides this. `scripts/deploy.sh` now clears `.next/cache` before building.
  If a style change ever "does nothing" on the server, compare the stylesheet hash
  in the served page before and after the deploy.

**Update 2026-11-25 (server cleanup, demo data, clinic dashboard):**

- Server test data removed with `scripts/cleanup-test-data.sh` (backup taken first):
  74 test patients, 15 test accounts and 8 leftover test bookings. Left: the 3
  original seeded appointments, 2 reports, both real accounts.
- Demo data added with `scripts/seed-demo.ts` (additive; the base seed truncates the
  audit log and must not be run on the server): 4 doctors (paediatrics, internal
  medicine, psychiatry, dermatology), 15 patients, 15 appointments in every state.
  The escalated example fires the real red-flag rule (the script refuses to
  continue if it does not).
- Clinic dashboard redesigned for real volume: filter chips with counts, patient
  search, Today / Upcoming / Earlier groups, avatars, a verified-items bar, an
  escalation accent, "Show all" for long history. Rules are unit-tested
  (`src/lib/appointment-list.ts`); `e2e/dashboard.spec.ts` covers the interaction.
- Known: dates and the Today/Upcoming split use the server's timezone, not
  Asia/Karachi. Pin `timeZone` in `formatDateTime` if the clinic should always see
  local time.
- Totals: 299 unit tests, 48 browser tests locally (+2 journey).

**Update 2026-11-25 (server reset):** `scripts/reset-server-demo.sh` run on the server
(backup `pre-reset-20261125-1422.sql.gz` in the server home). Result: 1 clinic, 6
doctors, 18 patients, 18 appointments, 10 reports, both patient logins kept, and the
audit log untouched at 701 events (the same count as before). The keep-audit mode was
tested locally first (136 audit rows before and after). Note for future work: a clinic
delete would blank `audit_event.clinic_id` (ON DELETE SET NULL) and so alter a hashed
field; do not delete the clinic row on a server with a live audit log.

**Update 2026-11-25 (reboot outage and network watchdog):** a reboot left the server off
the network for about 40 minutes. `eno1` (cable) has no cable and the USB Wi-Fi adapter
(`wlp0s20f0u8`, driver `rtl8xxxu` logs a probe error at boot) did not get online, so
Tailscale could not connect; it recovered after hands-on work at the machine. Mitigation:
`scripts/healthflow-net-watchdog.*` (see docs/deployment.md), logic tested with stand-in
commands (14 checks). Not yet confirmed on the server until the installer is run; a
network cable remains the more reliable fix.

**Update 2026-11-25 (microphone and HTTPS):** "Voice is unavailable" on the live site was
the browser, not the voice service: plain HTTP is not a secure context, so there is no
microphone API. Fixed by publishing the server over Tailscale HTTPS and letting `APP_ORIGIN`
hold a list (`src/lib/origin.ts`, 11 unit tests; both addresses accepted, foreign origins
still 403). Live check: microphone flow over HTTPS records and transcribes (200). ADR-0007's
"plain HTTP" consequence no longer holds for the Tailscale address; cookies are still not
marked Secure (`COOKIE_SECURE=0`) so the HTTP address keeps working.

**Update 2026-11-25 (speed, meeting go-ahead and two flow gaps):**

- *Typed answers:* about 5-9 s each on the 4-core server (button taps are instant). The
  AI request now puts the unchanging slot list first so the model can reuse its work, and
  the model is kept loaded for 24 h (`OLLAMA_KEEP_ALIVE`) so a quiet half hour no longer
  causes a ~30 s cold answer. A smaller or faster model would trade accuracy.
- *Meeting go-ahead (new):* the doctor saves a link, then clicks "Let the patient join".
  The patient sees a disabled Join with a waiting note until then; the link never leaves
  the server before the doctor opens it AND the patient has paid. Closing, or saving a
  different link, closes it. New column `appointment.meeting_opened_at`
  (migration 0009), audit events `appointment.meeting_opened/closed`. The doctor's
  appointment page now shows payment status and the open state.
- *Flow gap fixed:* the patient dashboard dropped an appointment the moment its time
  passed, hiding Join exactly when needed. It now stays for 6 h, and while the meeting is open.
- *Flow gap fixed:* the doctor's appointment page was "not found" for a booked
  appointment whose interview had not started (inner join), so the meeting could not be
  set. It now works without an interview.
- Flow written up in `docs/system-flow.md`. The patient's dashboard re-checks every ~20 s while a
  meeting is waiting, so Join turns on without a reload. Known: no push message when
  the tab is closed (no real e-mail/SMS sender).

**Update 2026-11-25 (AI accuracy):** the local 3B model (qwen2.5:3b) misread answers too
often, so the server now runs `LLM_PROVIDER=groq,ollama`: Groq (`openai/gpt-oss-120b`) first,
the local model as the backup if Groq is down or rate-limited. A live journey went from about
2 minutes to 29 seconds and every recorded answer was correct. Trade-off, chosen by the owner:
the patient's typed words (not their name or phone) now go to Groq. The consent text already
says "AI services", so no copy change was needed. To go fully private again, set
`LLM_PROVIDER=ollama,groq` or `ollama` in the server `.env` and restart.
