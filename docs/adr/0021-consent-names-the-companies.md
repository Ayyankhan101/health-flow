# 0021. The consent text names the companies

Date: 2026-12-31. Completes 0011. The version and the product name in the text changed again with [0023](./0023-the-product-is-called-shifa-flow.md).

## Decision

- **The text says who gets the words.** It names Microsoft Azure, which turns recordings into text, and Groq, which finds the answers and translates them. Both names stand together, because `SPEECH_PROVIDER=groq` is the planned way back (0011) and must not need another text.
- **Everybody is asked again.** `CONSENT_VERSION` is now `mvp-2026-12-31`. An earlier permission no longer counts for anything: no intake, no recording, no translation, no sharing of earlier visits. The patient agrees on the intake page or, with one button, in the profile.
- **The browser sends the text the patient read.** The server records the permission only when it is the present text, and stores the language of that text. A page left open during a release shows the old one, so agreeing there is refused.
- **Production does not start with a company the text leaves out.** `startup-check.ts` compares `LLM_PROVIDER` and `SPEECH_PROVIDER` with `CONSENT_COMPANIES`. Services on a machine of one's own (`local`, `ollama`) and `fake` are allowed.
- **Sixty recordings a day for each patient**, besides the twenty a minute. An intake with every answer spoken twice takes about twenty. After that the patient is asked to type. A recording that the company failed to read does not count. The day changes at 05:00 in Pakistan.

## Not chosen

Letting doctors go on seeing earlier visits under the old permission. That part of the text did not change, but it would make two rules for one permission, and the profile would say "not agreed" while doctors still read.

## Consequences

- To use another company, name it in the text in all four languages, add it to `CONSENT_COMPANIES` and raise `CONSENT_VERSION`.
- Until a patient agrees again, a booked doctor sees only their own visits with them. This includes the four fictional patients of the demo: `scripts/demo-records.ts` leaves accounts that exist as they are, so each has to press "I agree" in the profile once.
- The text is not reviewed by a lawyer or by native speakers. It does not say in which countries the companies work. Both are needed before real patients.
