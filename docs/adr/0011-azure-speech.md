# 0011. Azure for speech-to-text

Date: 2026-12-26. Supersedes 0001.

## Decision

Patients' voice clips are transcribed by Azure AI Speech, using fast transcription in its normal mode, in the East US region. The language follows the tab the patient selected: `en-IN`, `ur-IN` (also for Roman Urdu) and `ps-AF`. Pakistan versions of English and Urdu are not offered.

Voice is on for all three languages. The Pashto on/off switch promised in 0001 was never built and is dropped. The product owner chose this after seeing the results below, and their own testers check each language on the live site.

## What was measured

Real speakers are 30 clips per language from Google's public FLEURS recordings. Warning phrases are the Urdu and Pashto phrases in `red-flags.ts`, spoken by two computer voices inside a longer sentence. That is easier than a real patient.

| Language | Wrong words, real speakers | Warning phrases that still raised the warning |
| --- | --- | --- |
| Urdu | 14% | 32 of 42 |
| Pashto | 47% | 14 of 42 |

English was right in a team member's own recordings. Its phrases, spoken alone, raised 66 of 74 warnings.

Azure's "LLM Speech" mode costs the same and did better on the Pashto phrases (28 of 42), but it invented a sentence from a clip with almost no speech. An invented symptom is worse than a missing one, so it is not used.

## Consequences

- Warnings match exact phrases, so a misheard word can hide an emergency, above all in Pashto. The patient is asked to check the text, and the screen always says that HealthFlow is not an emergency service.
- Azure's documentation says fast transcription does not store audio or text. It does not say whether the data is used for training.
- To go back, set `SPEECH_PROVIDER=groq` and redeploy. Keep `GROQ_API_KEY` set for this.
- The consent text does not yet say that recordings go to an outside company, and there is no daily limit per patient. Both are needed before real patients.
