# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two primary users, confirmed equally primary — the product fails if either side fails:

- **Patients**: the person an appointment is for. They sign in with their own e-mail-verified account for the dashboard, and reach an interview through a single-use invitation link that needs no login. They answer in English, Urdu, Roman Urdu or Pashto (UI and question bank in all four, RTL for Urdu/Pashto), by voice or typing. Often low-tech-context: the link must just work.
- **Doctors and clinic admins**: clinicians with dashboard access to their clinic's reports. The doctor is the only person who makes clinical decisions. They read a structured, source-linked report before the consultation and may correct items (every correction recorded).

## Product Purpose

Healthflow collects a patient's *reported* medical history before an appointment and hands the doctor a structured, source-linked report, so the consultation starts with the patient's own words instead of paperwork. It is not a diagnostic system and not a clinical record. Success means: the patient completes the interview and the doctor trusts the report enough to start the consultation from it.

## Positioning

A neighboring product could not truthfully copy both of these:

1. **Every report item links to the utterance that supports it.** Items whose supporting utterance cannot be confirmed are shown as unverified, separately, and never presented as reported history — the report never guesses and never fills gaps.
2. **Hard non-diagnostic boundary enforced in code, prompt and UI.** The interview never names a condition, never names a medicine, never recommends a treatment; it only organises what the patient said.

Access is invitation-only: no utterance exists without a consent record (ADR-0003).

## Operating Context

- **Stage**: pre-pilot. All data in circulation is seeded demo data (demo clinic "Bashir Clinic"); no real patient has used it. Future work must present metrics, testimonials and clinic stories as demo unless the stage changes.
- **Deployment**: single self-hosted Arch Linux server (ADR-0007), Postgres 18 on the same box, HTTP on raw IP reachable only over Tailscale; nightly backup + retention timers; `scripts/deploy.sh` is the release path.
- **LLM/speech**: production LLM is Groq free tier through the provider interface in `src/packages/llm`; speech runs on the fake provider in this environment (`SPEECH_PROVIDER=fake`), real voice pending a key.
- **Development**: project-local Postgres on port 5433, deterministic fake LLM/speech providers, `npm run check` (typecheck + boundary lint + unit tests) and `npm run e2e` gate every change; behaviour changes start as a failing test (AGENTS.md).
- **Clinic onboarding material**: `docs/healthflow-workflow-guide.md` (+ PDF) with diagrams, logins and links.

## Capabilities and Constraints

- Interview flow: consent gate → structured questions from the clinician-reviewed question bank only → completion, skip/stop any time, emergency red-flag escalation that stops the interview.
- Patient dashboard: e-mail-verified account sign-in, a doctor directory (name + speciality) spanning clinics, and scheduling — the signed-in patient schedules a future appointment with a doctor, which claims (or creates) their clinic-scoped patient row and lists their upcoming appointments. Each scheduled appointment then carries an AI draft interview, a payment checkout and the doctor's meeting link, in that order.
- Report: assembled pre-appointment, source-linked items, verified/unverified/not-provided states, doctor corrections with reason, mark-as-reviewed.
- Four locales complete at all times — `en`, `ur`, `roman_ur`, `ps`. A missing key fails the test suite; patient-facing content not yet clinician-reviewed is flagged in `bank-meta.ts`.
- Vendor calls (LLM, speech) only through `src/packages/llm` and `src/packages/speech` — never from components or route handlers.
- Consent/invitation/token/audit code must keep the invariant: no utterance without a consent record.
- Open decisions (not yet made): real speech provider key (`ELEVENLABS_API_KEY`); clinician sign-offs outstanding (10 red-flag rules + 8 strings); Pashto content review outstanding.

## Brand Commitments

- Name: **Healthflow**. Tagline in use: "Guiding patients, supporting doctors".
- Terminology in `CONTEXT.md` is binding (clinic, doctor, patient, appointment, invitation, interview, utterance, reported history, report, slot, …) with explicit avoid-lists; keep it consistent in code, UI copy and docs.
- Voice: plain, honest, non-diagnostic, respectful of the patient's own words; never alarmist, never overclaiming. Errors name the problem and the recovery.
- Visual identity exists in code (teal brand, light/dark themes) and is the incumbent authority, documented in `DESIGN.md`.

## Evidence on Hand

- `docs/healthflow-workflow-guide.md` + `.pdf` (cover, TOC, four Mermaid diagrams, logins, links).
- `CONTEXT.md` (language contract), `docs/adr/0001…0008` (architecture decisions).
- Seeded demo clinic with demo reports (`npm run db:seed`).
- Test suite as executable evidence: 267 unit tests, 44 Playwright e2e tests (as of 2026-11-25).
- Absences future work must not fabricate: no real patient data, no real clinic testimonials, no case studies, no press, no published benchmark.

## Product Principles

1. The non-diagnostic line is the product: anything that looks like diagnosis, triage or prescribing does not ship.
2. Nothing is collected before consent, and nothing is invented afterwards — provenance over completeness.
3. Both sides of the market must work: a patient who won't finish and a doctor who won't trust are equally fatal.
4. Behaviour changes are proven by tests before implementation; four locales stay complete.
5. Stay honest about stage: demo until it isn't.

## Accessibility & Inclusion

- Four-language patient interface with full RTL layout for Urdu and Pashto; patients may read neither English nor Latin script.
- Voice-first path for low-literacy patients, with typing always available as the alternative; voice runs offline in this environment, so the text path must never depend on it.
- Patient-facing flows assume low bandwidth, small screens and first-time users with no training.
