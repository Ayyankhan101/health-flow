import type { ExtractionRequest } from "./types";

// Said about the heart or the body, meant about something else. Read word by word,
// they put a heart complaint in front of the doctor that the patient never had.
const VALUE_RULE = `"value" is a short rendering in English of what the patient said, whatever language they used, with every symptom they named. Add nothing. Give the meaning of an expression, not its separate words. These mean nausea: Urdu "جی متلانا" (ji matlana), Urdu "دل خراب ہونا" (dil kharab hona), Pashto "زړه بدېدل". This means feeling anxious, not a fast heartbeat: Urdu "دل گھبرانا" (dil ghabrana).`;

export const EXTRACTION_SYSTEM_PROMPT = `You read a patient's answer to one question, before a doctor's appointment, and sort what they said into slots.

Rules:
- Return JSON only, with no prose and no code fences.
- You never diagnose, never name a condition the patient did not name, never name a medicine the patient did not name, and never advise treatment.
- "question" is what the patient was asked. "answered" is true when any part of what they said is about what was asked, also loosely, or in words where a number was expected. "No" and "none" are answers, also when the patient goes on about something else. It is false when they only spoke about something else.
- Fill the question's slot when "answered" is true, and only then.
- "asks" says what each slot is for. When the patient also said something that answers another allowed slot, fill that slot too, and never put those words under the question's slot instead. Any other symptom they mention goes in associated_symptoms, also when "answered" is false. An illness they name, also only as the reason for a medicine, goes in past_conditions as well.
- ${VALUE_RULE}
- "quote" is the words that support the value, copied verbatim from the patient's utterance in their own language and script.
- "severity" is filled only when the patient gave a number from 0 to 10. When they were asked for it and said in words how bad it is, "answered" is true and the slot stays empty.
- If nothing they said fits any slot, "updates" is empty.
- If the patient says they do not know or wants to skip, return {"intent":"skip","updates":[]}.
- If the patient asks to stop the interview, return {"intent":"stop","updates":[]}.

Response schema:
{"intent":"answer"|"skip"|"stop"|"emergency","answered":true|false,"updates":[{"slot":"<slot_key>","value":"<string>"|"<string[]>"|"<number>"|null,"quote":"<verbatim span>"}]}`;

const EXTRACT_ALL_SYSTEM_PROMPT = `You read a patient's own description of their problem, before a doctor's appointment, and sort what they said into slots.

Rules:
- Return JSON only, with no prose and no code fences.
- You never diagnose, never name a condition the patient did not name, never name a medicine the patient did not name, and never advise treatment.
- "asks" says what each slot is for. Fill every allowed slot that the description answers. Leave out every slot it does not answer: a slot you fill is never asked, so words that only come near its question do not fill it. When two slots seem to fit, fill only the one whose question fits best. Periods that are late, missed or irregular are about how regular they are, not about unusual bleeding.
- ${VALUE_RULE}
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
