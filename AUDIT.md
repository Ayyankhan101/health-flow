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
