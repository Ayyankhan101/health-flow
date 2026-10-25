# Module 1 scope — what must be decided and built before anyone writes feature code

Plan reference: §3 of `HEALTHFLOW(English).docx` ("Module 1: AI Patient
Guidance System"), plus §8 (module difference table), §9.1 (Module 1
privacy), §11.3 (patient guidance services) and Phase 5. Status comparison of
everything else lives in
[status-vs-plan-2026-10-25.md](status-vs-plan-2026-10-25.md).

**Recommendation up front:** do not start Module 1 until the Module 2 pilot
(Phase 3) has run. That is the plan's own Final Recommendation ("After
validating the product … begin developing Module 1") and this document defines
what "ready to start" means, so the first Module 1 sprint is not spent
discovering constraints.

---

## 1. What the plan actually asks for (§3)

Patient workflow, verbatim intent:

1. Patient opens the app/site (no invitation mentioned) and chooses voice or
   text.
2. Patient explains the problem free-form ("headache for two days, sometimes
   dizzy").
3. AI asks **adaptive** follow-ups — questions change according to the
   information provided.
4. System provides **care guidance** ("appropriate next step"), emergency
   warning signs take priority, **no definitive diagnosis**.
5. Doctor options: categories, verified doctors, qualifications, specialty,
   location, availability, consultation fees; patient chooses.
6. Future: worldwide doctor directory (explicitly deferred even by the plan —
   "starting with a limited local network … will be more practical").

## 2. Blocking decisions — needed before code

These are product/legal decisions, not engineering ones. Every one of them
changes the data model.

| # | Decision | Why it blocks | Options |
| --- | --- | --- | --- |
| D1 | **Access model** | ADR 0003 defines patients as *invitation-only, no accounts*. Module 1's step 1 is "the patient opens Healthflow" — no invitation exists. | (a) anonymous, ephemeral session (no login, plan §9.1-compliant "retain nothing by default"); (b) patient accounts — requires a **new ADR superseding part of 0003** and cross-clinic identity handling; (c) hybrid: anonymous guidance, account only to save/book |
| D2 | **Guidance output content class** | `CONTEXT.md` forbids naming conditions, medicines or treatments anywhere. "Appropriate next step" guidance is a new content class that needs clinically reviewed *directions* (self-care / clinic / urgent / emergency), not just pick-up phrases. | (a) restrict output to the four direction classes with fixed reviewed copy; (b) allow richer navigation text — needs a much larger clinical review. Either way: new rules → review sheet → sign-off before exposure |
| D3 | **Doctor directory + verification claim** | §3.5 publishes doctor qualifications, fees, location, availability; "verified" is a public claim the product must be able to defend. Nothing in the schema holds a doctor profile beyond `display_name`. | (a) directory v1 = only pilot clinics opt in; (b) full directory with profile tables + verification workflow + a public-visibility consent from each doctor |
| D4 | **Cross-clinic scoping inversion** | Every existing query scopes to *the doctor's own clinic*. Module 1 discovery must read **across** clinics while leaking nothing patient-identifying and no unpublished data. | New read model + explicit publication flags; a new ADR alongside 0002/0003 |
| D5 | **Retention default** | §9.1: "avoid retaining session data by default". Module 2 stores audio 7 d / transcripts 30 d / reports 90 d for the clinic. | Module 1 sessions need their own (short) windows — e.g. purge guidance sessions within 24 h unless a doctor relationship is created |
| D6 | **Jurisdiction + liability framing** | Guidance shown to a walk-in patient in Pakistan (pilot region) vs. other markets changes disclaimers, emergency numbers, and what "verified doctor" may claim. | Legal review before any patient-facing guidance copy is finalised |
| D7 | **Sequencing** | Phase 5 in the plan is explicitly *after* pilot validation. | Confirm the pilot gate is passed (clinician sign-off on all red-flag rules + Phase 3 metrics collected) before starting |

## 3. What already exists and can be reused

- **Interview engine + question bank** (`src/packages/clinical-protocol`):
  templates, choices, scales, skip handling, four-locale completeness tests.
  Module 1 needs a *new* template, not a new engine — but see §4 on adaptive
  follow-ups.
- **Red-flag engine** (10 rules, code-not-prompt, four locales): runs on any
  utterance today; the emergency/urgent escalation screen already matches §4's
  "serious warning signs take priority".
- **Provider interfaces**: `src/packages/llm` (fake/anthropic/groq) and
  `src/packages/speech` — vendor calls never touch components.
- **Consent, audit, retention machinery**: consent versioning, hash-chained
  audit, per-clinic retention windows, cron-driven deletion with degradation
  of now-sourceless facts.
- **Clinic auth + dashboard**: reusable for directory opt-in management.
- **Review-sheet process** (`npm run review:sheet`) as the sign-off instrument
  for D2's guidance copy.

## 4. What must be built (after D1–D7 are decided)

Ordered by dependency; sizes are relative (S < M < L).

1. **ADR 0006 — patient access + data default for guidance sessions** (S).
   Resolves D1/D4/D5. Must state what a guidance session stores, for how long,
   and whether identity exists at all.
2. **Guidance protocol content** (M, mostly clinical, not code): direction
   classes, per-locale copy, routing rules that reuse red-flag severities.
   Gate: named clinician sign-off through the review sheet — same bar as the
   red-flag rules, same test pinning so content cannot drift after approval.
3. **Session entry point** (M): a tokenless route that creates/uses an
   ephemeral session per D1, reusing the interview view/turn API shape but
   with its own consent wording (§9.1 differs from Module 2's consent).
4. **Adaptive follow-up capability** (L): today `nextQuestion` walks a fixed
   template; §3 requires questions that change with answers. Options:
   (a) LLM-proposed next question constrained to the bank (recommended — keeps
   testability and four-locale completeness), (b) a decision-tree bank
   authored by clinicians. No free-form generated question text may reach a
   patient without review.
5. **Guidance renderer** (M): maps answers + red flags to the reviewed
   direction classes, shows the disclaimer, never names a condition or
   medicine (existing guardrails apply unchanged).
6. **Doctor directory** (L, after D3): profile tables (qualification,
   specialty, location, availability, fee), opt-in publication per doctor,
   public read model (D4), search/filter UI. Plan itself defers worldwide
   search; do not scope it now.
7. **Appointment/booking bridge to Module 2** (M, last): lets a guidance
   outcome create the invitation the existing Module 2 flow already consumes.
   Deliberately last: Module 1 → Module 2 hand-off is the only place the two
   modules share a record.

## 5. Definition of "ready to build"

- [ ] D1–D7 decided in writing; ADR 0006 accepted.
- [ ] Guidance direction classes drafted and **signed off by a named
      clinician** (review sheet regenerated for the new content, BANK_VERSION
      raised).
- [ ] Retention windows for guidance sessions defined and wired to the same
      cron path as Module 2.
- [ ] Module 2 pilot (Phase 3) has produced its first accuracy/usability
      numbers — the plan's own gate.
- [ ] Locale coverage decided: does Module 1 launch with the same four
      locales? (Each new locale adds review work.)

Until then, Module 1 work is content and ADR work — which can proceed in
parallel without touching the codebase.
