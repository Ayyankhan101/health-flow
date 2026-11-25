# Healthflow — plan vs. codebase status (2026-10-25)

Source plan: `HEALTHFLOW(English).docx` (17 sections, two modules). This
document compares every buildable claim in that plan against what exists in
this repository and what has actually been verified by tests.

**Headline:** the Module 2 MVP the plan recommends starting with (its
"Final Recommendation" and Phase 2) is ~90 % implemented and tested. The plan
document as a whole — both modules plus the business layer and field
execution — is ~55–60 % done.

Legend: ✅ built and verified by automated tests · ⚠️ built but awaiting a
human/field check · ❌ not started.

---

## Module 2 core — the plan's own "recommended starting point"

| Plan item | Status | Evidence in the repo |
| --- | --- | --- |
| §4.2 Secure link to the patient | ✅ | Single-use invitation, hashed at rest, 72 h expiry, rate-limited per IP (`src/lib/server/interviews.ts`, ADR 0003) |
| Voice **or** text conversation | ✅ text / ⚠️ voice | Text interview live through Groq; mic + transcript UI built; real STT/TTS still `SPEECH_PROVIDER=fake`, real-device verification is an open deployment task (ADR 0001, `docs/deployment.md`) |
| Adaptive follow-up questions | ✅ | Question bank + interview engine, 3 templates (13/12/6 questions), choices, 0–10 scales, one question at a time (`src/packages/clinical-protocol`) |
| §4.3 Structured report, sections A–G | ✅ | Implemented with the plan's exact section letters, its "Not provided" rule and its disclaimer verbatim; missing information is never inferred (`src/packages/report`) |
| Consent-gated sharing | ✅ | No utterance can exist without a consent record — unit-tested invariant (`src/lib/server/tests/interview-flow.test.ts`) |
| §4.3 Dr. Bashir's clinic example | ✅ | Literally the seed data: Bashir Clinic, Dr. Omar Siddiqui, mental-health template (`npm run db:seed`) |
| §4.4 Will-do list | ✅ | Collect, organise, identify unanswered items, share only per consent (`src/lib/server/reports.ts`) |
| §4.4 Will-not-do list | ✅ | Enforced in prompt + guardrails + copy; red flags are code, not prompt — chest-pain escalation tested end to end (`src/packages/clinical-protocol/lib/red-flags.ts`) |
| Emergency escalation protocol | ✅ | 10 rules, urgent/emergency classes, local emergency numbers shown on screen |
| §6 Flow steps 1–9 | ✅ except real STT | Step 7 "quality check" = verified/unverified quote-against-utterance machinery |
| §7 Doctor dashboard | ✅ | All 11 listed features: appointments, completion status, reports, medicines/history, missing-info indicators, review + correction with revisions, consent status, secure access, hash-chained audit logs, no-AI-diagnosis (`src/app/clinic`) |
| §10 Backend/AI components | ✅ | Sessions, conversation APIs, report generation, consent, delivery, admin/doctor roles, extraction, quality checking |
| §16 Taglines | ✅ | Both taglines on the landing page (`src/app/page.tsx`) |

## Built and verified since the plan was written (2026-10-25 hardening)

| Item | Status | Evidence |
| --- | --- | --- |
| `__Host-` cookie prefix + session rotation | ✅ | `src/lib/server/tests/auth-session.test.ts` (5 tests) |
| Retention cron route with fail-closed guards | ✅ | `GET /api/cron/retention`: 503 without `CRON_SECRET`, 401 wrong bearer, 200 correct — proven live and unit-tested (`src/lib/server/tests/retention.test.ts`) |
| Retention deletes transcripts of finished interviews, then degrades the report items that cited them | ✅ | `runRetention` + `degradeItemsWithoutSource`; a doctor-corrected item stays verified (its authority is the revision) |
| Stopped (abandoned) interview cannot be silently resumed or re-stamped as completed | ✅ | `submitTurn` refuses before any write; assertions pin status, `completedAt`, utterances and audit chain |
| Stop leaves a real completion record (status, report, audit) + on-screen Stop control | ✅ | Stop on the interview screen → `abandoned` row, report assembled, chain intact (`interview-flow.test.ts`); e2e `patient.spec.ts` stop test — also caught and fixed a view/DB divergence that showed "report ready" after stop |
| Patient status screen when a finished link is reopened | ✅ | `src/app/i/[token]/page.tsx` shows delivery status instead of a dead closed screen |

## ⚠️ Built, pending human or field verification

- **Clinician sign-offs**: `npm run review:sheet` regenerates
  [protocol-review-2026.10-pilot.1.md](protocol-review-2026.10-pilot.1.md);
  all 10 red-flag rules still show ⚠️ NOT reviewed (reviewer name + date
  needed). en/ur/roman_ur content has a named reviewer in `bank-meta.ts`;
  Pashto needs a native-speaker review.
- **Real-device voice** (en/ur/roman_ur): mock-tested only.
- **§13 metrics**: `/clinic/metrics` measures the product side (interview
  funnel, verified items, corrections); business and privacy metrics are not
  instrumented.
- **§15 Days 1–30 research**: docs and privacy requirements exist (6 ADRs),
  but doctor interviews are human fieldwork.

## ❌ Not started (mostly by the plan's own sequencing)

- **Module 1 (§3) entirely** — open-app entry, free-form voice/text guidance,
  adaptive follow-ups outside a template, doctor categories/credentials,
  worldwide doctor search. The plan itself puts this in Phase 5, after the
  Module 2 pilot. Scoped separately in [module-1-scope.md](module-1-scope.md).
- **§11 business layer**: pricing, subscriptions, hospital contracts — no code
  (correct for a pre-pilot product).
- **Security programme items**: vendor security reviews, monitoring/alerting,
  incident-response process — no artifacts.
- **§12 Phase 3 controlled pilot** — not run; that is the gate the sign-off
  and deployment config feed into.

## Score by the plan's own phases

| Phase | Status |
| --- | --- |
| Phase 1 — doctor research | ≈ 50 %: structure, privacy docs and consent model done; interviews are human fieldwork |
| Phase 2 — Module 2 prototype | **complete** (voice pending real-device check) |
| Phase 3 — controlled pilot prep | ≈ 50 %: accuracy tests, review sheet and metrics ready; usability/privacy/security reviews and the pilot itself pending |
| Phase 4 — improvements | untouched (needs pilot feedback) |
| Phase 5 — Module 1 | untouched (see [module-1-scope.md](module-1-scope.md)) |

## Verification state (2026-10-27)

- `npm run check` — green (typecheck, boundary lint, **147 unit tests** across
  22 files).
- `npm run e2e` — **8 Playwright tests**: sign-in, link issuance, first-run
  tour + replay, consent + full interview, red-flag escalation incl.
  reopened-link status, stop + status screen, first-time patient intro +
  reopen, report correction → mark-as-reviewed (the correction must write its
  revision, keep the patient's original quote and move the quality counters;
  the reviewed state must survive a reload). Green in CI on a fresh database;
  and, since the tour backdrop check freezes transitions before reading the
  ring's position (commit "Stop the tour backdrop check reading the ring
  mid-glide"), green locally too.
- UI walkthrough: [pics/](../pics) holds a 27-shot capture of every window
  (clinic tour, appointment, patient interview, corrections, red-flag report),
  regenerated by `node capture-pics.mjs` against the dev server.
- LLM outage resilience: `LLM_PROVIDER=anthropic,groq` failover chain tested
  (`src/packages/llm/tests/chain.test.ts`, 8 tests).
- Nothing was skipped or suppressed to get here.

Dev-data note: retention runs during testing delete aged transcripts/audio in
the local database; `npm run db:seed` resets it.
