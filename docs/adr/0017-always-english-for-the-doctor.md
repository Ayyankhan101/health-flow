# 0017. Always in English for the doctor

Date: 2026-12-30. Adds to 0014 (what the doctor reads).

## Decision

- **Whatever language a patient uses, the doctor reads English.** The AI already wrote each line of the summary in English. Three things were not: the patient's full words, a line the patient rewrote before sending, and everything that was kept in the patient's words because the AI did not answer.
- **One AI call when the patient presses Send.** It covers all three. A doctor only ever holds a sent report, so this is early enough. It is not joined to the call that reads an answer: a long translation could break that call, and the answer would be lost with it.
- **Sending never waits on it for long and never fails because of it.** After 12 seconds, or on an error, the report is sent without English.
- **The doctor can ask again.** Such a report says "Not in English yet" and offers "Translate to English". The button works only for a doctor who may read that report, while the patient's consent stands, 20 times a day for each doctor. It leaves an audit entry without content.
- **The English stands first, marked "Translated by computer", with the patient's words under it.** The original is what counts. The English never becomes a line's value or a quote.
- **It is kept beside the report, not in it.** `symptom_submission.english_cipher` is one encrypted map from each text to its English. Report versions, the first AI draft and "changed by the patient" stay as they are, and a text that leaves the report takes its English with it.
- **The AI translates in full, close to the patient's words, and names nothing new.** Asked for "word for word" it kept the word order of Pashto, which a doctor cannot read. When the English names an illness or a medicine from the word list (`guardrail.ts`) that is not in the original, the page says so. The list is short: an illness that is not on it, such as "hypertension", is not noticed.
- **Every text has a number in the request and in the reply.** One that the AI leaves out stays without English; it cannot move the others to the wrong words.
- **The warning check reads the English too**, at Send and when a doctor asks for it later. Not during the questions, where a false alarm would end them.
- **The patient's own pages stay in the patient's language**, because they have to be able to check their words.

## Consequences

- **Only Groq translates.** Without it in `LLM_PROVIDER` the page says "Not in English yet" and offers no button.
- **An intake in another language costs one more AI request.** An intake in English costs none, unless it holds Urdu or Pashto letters. All of them count against the daily limit of the AI service.
- **Roman Urdu in an intake done in English is not noticed.** The letters are the same as in English. The doctor then reads it as it was typed.
- **"Known conditions" in the patient's profile are not translated.** They are not part of a report.
- **Pashto is the weak language.** In a trial with the real model on 30 December 2026, Urdu and Roman Urdu came out right, but Pashto coughing became "vomiting", loose stools "a runny nose", the throat "the chest", a knee "the neck" and urine "menstruation". The meaning of such words now goes along with the request (`EXPRESSIONS` in `src/packages/llm/lib/prompts.ts`), for the summary too. Other words can still be wrong, which is why the original always stands under the English.
- **The translation was not checked by a doctor or a native speaker.** This has to be done before real patients use the site, for Pashto first.
- **Reports sent before this release have no English** until a doctor presses the button.
- **Going back to the release before needs no extra step.** Migration `0016` only adds a column that the older code ignores.
