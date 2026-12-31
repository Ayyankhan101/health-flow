# 0018. Each doctor their own questions

Date: 2026-12-30. Adds to 0014 (questions by field) and 0016 (five questions, read aloud).

## Decision

- **A doctor can replace the five questions of their field for the patients who book them.** The list has one to five questions in the doctor's order. Without a list, and for a patient without a booking, nothing changes.
- **A question is a ready one or an own one.** A ready one comes from the question bank and is stored by its key, so a corrected translation reaches every doctor. An own one is stored as `own_1` to `own_5` with its text in all four languages. A ready question with one word changed is an own one.
- **The AI translates, the doctor answers for it.** The doctor writes in one language and can have the other three filled in. Their own wording stays as typed. The page marks the rest "Translated by computer. Please check." and saves only after the doctor confirms that all four ask the same thing. The translation saves nothing.
- **An intake keeps the list it began with** (`symptom_submission.questions`), and a report keeps the text of its own questions (`questionTexts`). A later change of the list alters no open intake and no sent report. Rewriting the first words begins a new intake: with the doctor's present list on the page of the booking, otherwise with the list the draft had, unless the patient picks another type of doctor.
- **What the doctor left out is neither asked nor called missing.** The common lines (how long, how bad, medicines, allergies, earlier doctor visits) are still filled when the patient mentions them, and otherwise shown to the doctor as "Not asked".
- **No question names an illness or a medicine.** The English word list (`guardrail.ts`) checks all four texts at every save. Since 31 December 2026 the same illnesses and medicines are also refused by their Urdu, Roman Urdu and Pashto names (`blocked-names.ts`), which no native speaker has checked yet. "Sugar" in Roman Urdu is refused because it is the everyday name for diabetes, so a question about eating sugar has to say "cheeni". The AI is asked as well when it translates.
- **Everything reads the questions through `templateOf(state)` or `templateOfSubmission(submission)`.** `getTemplate` alone would miss a doctor's list.
- **Saving, and going back to the standard list, each leave an audit entry**: how many own and ready questions, which languages the AI filled in and a hash of the list, not the text.

## Consequences

- **An own question is not in the reviewed question bank.** The doctor who wrote it vouches for it. No second person approves it, and a wrong translation that the doctor cannot read goes to patients.
- **An own question raises no emergency warning by itself.** A plain "yes" to "Does your chest hurt?" is not noticed. Words in an answer that name a warning sign are, as before. The page tells the doctor.
- **The word list is short and nearly all English.** It has four words in Urdu script and none in Pashto. An own question that the doctor typed in all four languages is checked only against that list, so "gout", or an illness named only in Urdu or Pashto, gets through.
- **A report that was answered before the booking keeps its own questions.** The patient can send it to a doctor with a list, and nothing tells that doctor that their questions were not asked.
- **The answers go to the AI service**, so the page tells doctors not to ask for identity card numbers or addresses.
- **Translating costs one AI request a question**, at most 10 a day for a doctor and 20 for all of them, because patients share the same daily limit. Without Groq there is no button, and the doctor types all four languages.
- **Two open tabs:** the list saved last counts.
- **The menu bar of a doctor no longer has "My profile"**, which is in the account menu. A sixth entry did not fit.
- **Going back to an older release needs one step first**, see "Going back past the doctors' own questions" in `docs/deployment.md`.
