import type { ExtractionResult } from "@/packages/clinical-protocol";
import type { ExtractionRequest, LlmProvider } from "./types";

// Phrases that really are a skip. A model that says "skip" for anything else
// (e.g. "No long-term illness") has misread an answer as a refusal.
const SKIP_PHRASE =
  /^(skip|no idea|i don'?t know|don'?t know|not sure|nahi pata|maloom nahi|نہیں پتہ|نه پوهیږم)/i;

// Yes and No in the four languages, as whole words. Many questions have the same
// short answer, so an equal value is no copy when the patient did say yes or no.
const PLAIN_ANSWERS = [
  {
    value: /^(no|none|nothing|never|not yet|not any)\.?$/,
    said: /(?<![\p{L}\p{M}])(no|not|none|never|nothing|[a-z]+n['’]t|na|nah|nai|nahi|nahin|نہیں|نہ|نه|نشته|هیڅ)(?![\p{L}\p{M}])/u,
  },
  {
    value: /^yes\.?$/,
    said: /(?<![\p{L}\p{M}])(yes|yeah|ji|jee|haan|han|ہاں|جی|هو)(?![\p{L}\p{M}])/u,
  },
];

/**
 * Guards around whichever model is configured:
 *
 * 1. A tapped choice button or scale number is already an exact answer: there
 *    is nothing to interpret, and a small model sometimes fails to take a plain
 *    "Yes". Those turns are answered deterministically, without the model.
 * 2. Everything else goes to the real provider, then its output is checked. A
 *    small model can copy an earlier answer into the wrong field (the report
 *    then shows e.g. Allergies = "Some dizziness" under the quote "No allergies
 *    that I know of"). Such a copy is dropped.
 * 3. If nothing valid is left for a free-text question, the patient's own words
 *    are recorded verbatim: always faithful, never silently lost.
 */
export class ExactAnswerLlmProvider implements LlmProvider {
  readonly id: string;

  constructor(private readonly inner: LlmProvider) {
    this.id = inner.id;
  }

  async extract(request: ExtractionRequest): Promise<ExtractionResult> {
    const exact = exactAnswer(request);
    if (exact) return exact;
    return guardOutput(request, await this.inner.extract(request));
  }
}

function norm(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function guardOutput(
  request: ExtractionRequest,
  inbound: ExtractionResult,
): ExtractionResult {
  // A skip the patient did not ask for is an answer the model misread. (The
  // Skip button never reaches the model, so this only sees typed or spoken text.)
  const misreadSkip =
    inbound.intent === "skip" &&
    request.utterance.trim() &&
    !SKIP_PHRASE.test(request.utterance.trim());
  const result: ExtractionResult = misreadSkip
    ? { intent: "answer", updates: [] }
    : inbound;
  if (result.intent !== "answer") return result;

  const utterance = norm(request.utterance);

  // Drop (a) a blank value, which is not an answer, and (b) a value that equals
  // another slot's earlier answer and that the patient did not say this turn.
  // The same slot read again is not such a copy: it tells the caller that the
  // patient spoke about that, and not about the question.
  const updates = result.updates.filter((update) => {
    const value = norm(
      Array.isArray(update.value) ? update.value.join(", ") : update.value,
    );
    if (value.length === 0) return false;
    const copied = request.alreadyProvided.some(
      (entry) => entry.slot !== update.slot && norm(entry.value) === value,
    );
    const said =
      utterance.includes(value) ||
      PLAIN_ANSWERS.some(
        (plain) => plain.value.test(value) && plain.said.test(utterance),
      );
    return !copied || said;
  });

  if (
    updates.length === 0 &&
    request.question.kind === "text" &&
    request.utterance.trim()
  ) {
    const text = request.utterance.trim();
    return {
      intent: "answer",
      updates: [{ slot: request.question.slot, value: text, quote: text }],
    };
  }

  return { ...result, updates };
}

function exactAnswer(request: ExtractionRequest): ExtractionResult | null {
  const text = request.utterance.trim();
  const { question } = request;

  if (question.kind === "choice" && question.choices) {
    const hit = question.choices.find(
      (choice) => choice.label.trim().toLowerCase() === text.toLowerCase(),
    );
    if (hit) {
      return {
        intent: "answer",
        updates: [{ slot: question.slot, value: hit.value, quote: text }],
      };
    }
  }

  if (question.kind === "scale" && /^\d{1,2}$/.test(text)) {
    const value = Number.parseInt(text, 10);
    if (value >= 0 && value <= 10) {
      return { intent: "answer", updates: [{ slot: question.slot, value, quote: text }] };
    }
  }

  return null;
}
