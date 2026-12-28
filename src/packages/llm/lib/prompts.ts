import type { ExtractionRequest } from "./types";

export const EXTRACTION_SYSTEM_PROMPT = `You read a patient's answer to one question, before a doctor's appointment, and sort what they said into slots.

Rules:
- Return JSON only, with no prose and no code fences.
- You never diagnose, never name a condition the patient did not name, never name a medicine the patient did not name, and never advise treatment.
- "question" is what the patient was asked. Fill its slot only when the patient actually answered that question. "No" and "none" are answers.
- "asks" says what each slot is for. When the patient said something that answers another allowed slot, fill that slot, and never put those words under the question's slot instead.
- "value" is a short English rendering of what the patient said. Add nothing.
- "quote" is the words that support the value, copied verbatim from the patient's utterance in their own language and script.
- "severity" is filled only when the patient gave a number from 0 to 10.
- If the patient answered nothing, return {"intent":"answer","updates":[]}.
- If the patient says they do not know or wants to skip, return {"intent":"skip","updates":[]}.
- If the patient asks to stop the interview, return {"intent":"stop","updates":[]}.

Response schema:
{"intent":"answer"|"skip"|"stop"|"emergency","updates":[{"slot":"<slot_key>","value":"<string>"|"<string[]>"|"<number>"|null,"quote":"<verbatim span>"}]}`;

const EXTRACT_ALL_SYSTEM_PROMPT = `You read a patient's own description of their problem, before a doctor's appointment, and sort what they said into slots.

Rules:
- Return JSON only, with no prose and no code fences.
- You never diagnose, never name a condition the patient did not name, never name a medicine the patient did not name, and never advise treatment.
- "asks" says what each slot is for. Fill every allowed slot that the description answers. Leave out every slot it does not answer.
- "value" is a short English rendering of what the patient said. Add nothing.
- "quote" is the words from the description that support the value, copied verbatim in the patient's own language and script.
- "severity" is filled only when the patient gave a number from 0 to 10.

Response schema:
{"intent":"answer","updates":[{"slot":"<slot_key>","value":"<string>"|"<number>","quote":"<verbatim span>"}]}`;

export function systemPromptFor(request: ExtractionRequest): string {
  return request.task === "extract_all" ? EXTRACT_ALL_SYSTEM_PROMPT : EXTRACTION_SYSTEM_PROMPT;
}

export function buildExtractionUserMessage(request: ExtractionRequest): string {
  // Field order matters for speed. A local model reuses the work it did on the
  // beginning of the previous request, but only while that beginning is
  // byte-identical. So the long part that never changes within an interview (the
  // slot list) comes first, then what changes each turn, with the patient's own
  // words last. Order carries no meaning for the model's answer.
  return JSON.stringify({
    task: request.task ?? "extract_turn",
    locale: request.locale,
    template: request.templateId,
    allowed_slots: request.allowedSlots.map((slot) => ({
      key: slot.key,
      kind: slot.kind,
      asks: slot.asks ?? "",
      options: slot.options ?? [],
    })),
    question: {
      id: request.question.id,
      slot: request.question.slot,
      kind: request.question.kind,
      text: request.question.text,
      choices: request.question.choices ?? [],
    },
    already_provided: request.alreadyProvided,
    patient_utterance: request.utterance,
  });
}
