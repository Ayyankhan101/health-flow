# 0014. Questions by the doctor's field, one summary, and drafts the patient can fix or remove

Date: 2026-12-28. Amends 0012 (the three blocks, and what the lifelong log keeps).

## Decision

- **Questions by field.** Every patient is asked the common questions (how long, how bad, medicines, allergies, already seen a doctor), then five for the doctor's field. They are kept in code, in `src/packages/clinical-protocol/lib/specialty-questions.ts`, one row per question in four languages. The booked doctor's field decides the set; without a booking the patient picks the type of doctor. What the patient has already said is not asked again.
- **An answer goes to the line it answers.** A reply may also fill other empty lines, but it never replaces a filled one. If it holds something for another line and nothing for the question, the question is asked once more. In every other case the patient's words are kept as the answer. The page says which question a reply belongs to, so a tab left open cannot file it under another one.
- **One summary, main complaint first.** The order is now the main complaint, highlighted; the questions with their answers and what was not mentioned; then the patient's own words. The patient, the doctor and the health record all show this one summary. As before, it only arranges what the patient said.
- **The patient corrects, the doctor reviews.** Before saving, the patient can record again, rewrite the first words or have a question asked again. The old words are deleted, with any AI version made from them. The words behind one answer stay when they also filled a line that would not be asked again, such as a symptom the patient mentioned: that line would be lost without the patient knowing. After saving, a line is corrected as text and becomes a new report version. This is possible until the doctor marks the report as reviewed. The doctor gets a notice in the app when a report they already have changes.
- **Removing a draft.** A patient can delete an intake for good while no appointment holds it. An appointment counts even when it was cancelled, because a doctor may have read the report. The audit trail keeps that a draft was removed, without its content. It also works after consent is withdrawn.
- **Warnings stay.** A red flag that was raised is not taken back when the words behind it are changed, also when the patient rewrites the first words. Someone whose warning came from a voice mistake removes the draft and starts again. When a report is saved, every line of it is checked again, each on its own, so a "no" on one line does not hide a warning on another. A "no" counts only as a whole word, in every language: the Urdu word for "month" contains it.

## Consequences

- **The five questions of all eight fields are samples.** No doctor has checked them. `SPECIALTY_REVIEW` in `bank-meta.ts` records the sign-off for each field, and `npm run review:sheet` prints the page a doctor checks.
- **A key is never reused.** Stored answers point at it. A replaced question stays in the file as `retired`, so an old report never shows an answer under a different question. Nobody new is asked it, but a draft that was waiting on it can still be answered and finished.
- **An answer to a field question raises no warning by itself.** The red flag rules read words, not a "yes" to a question. Two facts joined by "and" ("pregnant and bleeding") are also read apart, so no rule sees both. Which answers mean an emergency has to be decided with a doctor before real patients use the site.
- **A "no" about something else can still hide a warning.** In "no sleep since yesterday chest pain", without a comma or a full stop, the "no" is read as part of the chest pain. Speech often comes back without punctuation. Pashto also uses its word for "no" to say "since". Both were so before this release.
- **A line the patient corrects after saving is stored in the patient's language.** The doctor reads that line untranslated.
- **A sent report cannot be taken back.** The patient can correct it until it is reviewed. Taking it away from the doctor would need a change to the database and to the review step.
- **Drafts finished before this release still open.** They keep the `intake` template and its questions.
