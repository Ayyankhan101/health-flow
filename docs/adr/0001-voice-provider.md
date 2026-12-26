# Voice provider: ElevenLabs for both speech-to-text and text-to-speech

Status: superseded by 0011

The pilot must support Urdu, Pashto, Roman Urdu and English speech. Amazon Transcribe and Amazon Polly support none of Urdu or Pashto, and Google's standard TTS voices cover Urdu only as `ur-IN`; ElevenLabs Scribe v2 Realtime lists both Urdu (`urd`) and Pashto (`pus`), and Eleven v3 lists both (`ur`, `ps`) for synthesis. Using one vendor keeps the data-processing surface to one contract instead of two. Deepgram Nova-3 (`ur`, `ps-AF`, streaming, cheaper per minute) stays as a drop-in adapter behind `SpeechProvider` because ElevenLabs rates both languages as "moderate" word-error-rate and the choice must be re-testable on real clinic audio.

## Consequences

Pashto voice is feature-flagged until it passes the live accuracy check on consented recordings; text input is always available.
