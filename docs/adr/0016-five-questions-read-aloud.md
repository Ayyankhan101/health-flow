# 0016. Five questions, read aloud

Date: 2026-12-29. Amends 0014 (which questions are asked).

## Decision

- **Five questions, all for the doctor's field.** The common ones (how long, how bad, medicines, allergies, already seen a doctor) are no longer asked. They are still filled when the patient mentions them, and the patient can still answer them from the summary. A doctor whose field has no list of its own gets the common ones, as before. The product owner chose this to keep the intake short.
- **The doctor sees what was never asked.** Such a line stands under "Not asked", apart from "not mentioned", because an empty line about medicines or allergies can be read as "none" by someone who prescribes. The report itself records it, so it does not change when the questions do. Reports made before this release keep "not mentioned".
- **"None" is written only when that was the question.** Medicines, allergies, past illnesses and an earlier doctor have no question of their own any more, so the AI could file the "no" to one question under them: "No, nobody in my family has heart disease" became "no past illness". Such a line now takes only something with a name, such as "metformin" or "none except penicillin". A mere "none" leaves it under "Not asked", also when the patient did say it; their words stand below the summary. One missed costs the doctor a question, one guessed would tell the doctor something the patient never said. "Saw a doctor" and "takes medicine" are more than a yes, so they stay. A question list that does ask about these lines keeps a "none" said earlier, unless the same words fill another line as well: then it asks.
- **Each question is read aloud when it appears.** The patient hears it, then presses the microphone and answers. "Listen" repeats it. A checkbox turns the voice off, is there before the first question, and is remembered on that phone, because a question about pregnancy can be private. The text is always on the screen too.
- **Azure speaks, through `src/packages/speech`.** The voices are `en-IN-NeerjaNeural`, `ur-PK-UzmaNeural` and `ps-AF-LatifaNeural`. Roman Urdu is spoken from the Urdu text, because no voice reads it. A browser's own voice was not used: hardly any phone has one for Pashto, and few have one for Urdu.
- **The browser never sends the words to speak.** It names its draft and the question on the screen; the server checks that both are that patient's and still open, and speaks its own text. Otherwise anyone with an account could make the service say anything, at our cost.
- **Never into a recording.** The microphone, the next question and leaving the page stop the voice, also while a clip is still loading.

## Consequences

- **No consent and no audit entry are needed to hear a question.** Only the text of the question goes to Azure: no name, no answer, nothing the patient said. The page that shows the question already records that the draft was read.
- **Asking neither medicines nor allergies has no clinical sign-off.** Doctors ask about them in the visit. This has to be settled with a doctor before real patients use the site.
- **The voice uses the same key as voice input** and needs no new setting. It works with `SPEECH_PROVIDER=azure` and a regional endpoint (`https://REGION.api.cognitive.microsoft.com`). `SPEECH_PROVIDER=fake` shows the controls too but plays silence, for development and the browser tests. With anything else, or nothing set, the page shows no controls and works as it did.
- **Each question is bought once per language** and kept in memory until the app restarts, at most 300 of them. One patient can ask for 60 in ten minutes.
- **A phone plays sound only after a tap.** The first tap anywhere on the page prepares the voice. A page opened again with a question waiting stays silent until "Listen" is pressed.
- **Whether a value names something is told from its English**, by `namesSomething` in `src/packages/llm/lib/exact.ts`. Two rules before it looked at the patient's own words instead, and failed: a word such as "take", "seen" or "illness" also occurs in answers about something else, and a medicine written in Urdu or Pashto was not recognised. An unknown word after a "no" belongs to the "no", so "No relief from Panadol" is lost from the medicines line.
- **A field without a list of its own still asks these questions**, so there the AI can still take a vague "no" as the answer to a later one, as before this release.
- **Not tried on a real iPhone.** The steps that iPhones need are in place (`question-player.ts`), but only a person with one can confirm the sound and its loudness after a recording.
- **Going back to the release before needs no extra step.** An open draft is then asked the common questions too.
