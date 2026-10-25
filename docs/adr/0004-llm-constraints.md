# The language model never receives patient identity and never decides the next clinical topic

Status: accepted

Prompts carry a pseudonymous session id and the transcript only — never name or phone. The model's job is limited to two validated operations: extract slot values that quote the patient's utterance, and choose the next question id from the allow-listed bank for the current template. Anything outside that schema is discarded and the engine falls back to the bank's own priority order. The output guardrail rejects any message containing a condition name or drug name and substitutes an approved template.

## Consequences

Prompt-injection through a patient utterance cannot change the interview's clinical scope, because unlisted question ids are not executable and unanswered slots are always served from the bank. Anthropic does not train on API data by default and deletes API inputs within 30 days; zero-data-retention is a contractual upgrade, not a default, and must be requested before live patient data.
