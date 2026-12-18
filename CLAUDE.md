# Healthflow — agent notes

Patient intake, doctor booking and video consultation. The AI collects reported history only: it must never diagnose, name a condition, recommend or name a medicine, or state a treatment. Read [CONTEXT.md](./CONTEXT.md) before naming anything in code, UI copy or docs.

## Before you change behaviour

- **Interview, report or red-flag logic**: read [CONTEXT.md](./CONTEXT.md) and [src/packages/README.md](./src/packages/README.md). Every new behaviour starts as a failing test (`npm test`).
- **Question text, report labels or patient copy**: four locales must stay complete — `en`, `ur`, `roman_ur`, `ps`. Run `npm test` (the completeness test fails on a missing key) and mark unreviewed content in `src/packages/clinical-protocol/lib/bank-meta.ts`.
- **Anything touching consent, accounts, clinical records or audit**: read [docs/adr/0010-srs-first-mvp.md](./docs/adr/0010-srs-first-mvp.md) and keep the invariant that no utterance exists without a consent record. Every query checks ownership, and every read of a clinical record is audited.
- **Vendor calls (LLM, speech)**: go through the provider interfaces in `src/packages/llm` and `src/packages/speech`; never call a vendor from a React component or a route handler directly.

## Commands

`npm run dev` · `npm test` · `npm run typecheck` · `npm run lint:boundaries` · `npm run db:migrate` · `npm run db:seed` · `npm run admin:create`

`npm run check` runs typecheck, boundary lint and unit tests together.

## Skill routing

When the user's request matches an available skill, invoke it via the Skill tool. Route only to skills in the session's available-skills list; answer directly for quick questions or small scoped edits.

Key routing rules:
- Product ideas/brainstorming → invoke /office-hours
- QA/testing site behavior → invoke /qa
- Code review/diff check → invoke /review
- Ship/deploy/PR → invoke /ship

Do not suggest or auto-invoke other gstack skills: they run when the user types them, or when a running skill hands off to them (`gstack-config set proactive all` routes every skill).
