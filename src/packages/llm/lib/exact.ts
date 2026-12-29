import type { ExtractionResult, SlotUpdate } from "@/packages/clinical-protocol";
import { scoreOf } from "./score";
import type { ExtractionRequest, LlmProvider } from "./types";

// Phrases that really are a skip. A model that says "skip" for anything else
// (e.g. "No long-term illness") has misread an answer as a refusal.
const SKIP_PHRASE =
  /^(skip|no idea|i don'?t know|don'?t know|not sure|nahi pata|maloom nahi|نہیں پتہ|نه پوهیږم)/i;

// Not knowing is an answer: asking the same thing again would not help.
const NOT_KNOWN = new RegExp(
  [
    "^(i )?(do not|don['’]?t) (know|remember)|^not sure|^no idea",
    "^(mujhe )?((pata|maloom|yaad) nahi|nahin? (pata|maloom|yaad))",
    "^(مجھے )?((پتہ|پتا|معلوم|یاد) نہیں|نہیں (پتہ|پتا|معلوم|یاد))",
    "^(زه )?نه پوهیږم",
  ].join("|"),
  "i",
);

// Yes and No in the four languages, and the small words around them. "na" is left
// out: in "hai na" it only asks for agreement.
const YES = ["yes", "yeah", "haan", "han", "ہاں", "هو"];
const NO = [
  ...["no", "not", "none", "nothing", "never", "nah", "nai", "nahi", "nahin"],
  ...["نہیں", "نہ", "نه", "نشته", "هیڅ"],
];
// On their own, "ji" and "bilkul" are a yes too.
const POLITE = ["ji", "jee", "جی", "hai", "ہے", "bilkul", "بالکل"];
const AROUND = [
  ...POLITE,
  ...["koi", "kuch", "bhi", "abhi", "any", "yet", "at", "all"],
  ...["کوئی", "کچھ", "بھی", "ابھی"],
];

/** With a yes or a no these still name nothing: "nothing like that", "aisa kuch nahi". */
const FILLER = [
  ...["like", "that", "this", "these", "those", "them", "such", "thing", "of", "the"],
  ...["i", "it", "is", "there", "have", "really", "else"],
  ...["aisa", "aisi", "aise", "masla", "baat", "cheez"],
  ...["ایسا", "ایسی", "مسئلہ", "بات", "چیز"],
  ...["داسې", "ستونزه", "شی", "خبره"],
];
/** Said out of politeness in a reply: "No, doctor". */
const ADDRESS = ["sir", "doctor", "sahab", "صاحب", "ڈاکٹر", "صیب", "ډاکټر"];

const wordsOf = (text: string): string[] => text.match(/[\p{L}\p{M}\p{N}'’]+/gu) ?? [];

/**
 * Whether a quote says no more than yes or no, so not what it is about. A first
 * description replies to nobody: "no doctor" in it does say what it is about.
 */
function namesNothing(quote: string, isReply: boolean): boolean {
  const words = wordsOf(quote);
  const reply = [...YES, ...NO, ...POLITE];
  const empty = [...reply, ...AROUND, ...FILLER, ...(isReply ? ADDRESS : [])];
  return (
    words.some((word) => reply.includes(word)) &&
    words.every((word) => empty.includes(word))
  );
}

/** Whether words start with a yes or a no, hold one anywhere, and hold nothing else. */
function plainReply(utterance: string) {
  const words = wordsOf(utterance);
  const kinds = words.map((word) => {
    if (YES.includes(word)) return "yes";
    if (NO.includes(word)) return "no";
    return AROUND.includes(word) ? "around" : "other";
  });
  const start =
    kinds.find((kind) => kind !== "around") ??
    (words.some((word) => POLITE.includes(word)) ? "yes" : "other");
  return {
    start,
    holds: start !== "other" || kinds.some((kind) => kind === "yes" || kind === "no"),
    only: kinds.every((kind) => kind === start || kind === "around"),
  };
}

/** Whether a value the model gave says yes or no anywhere, such as "Takes no medicines". */
export const holdsYesOrNo = (value: unknown) => plainReply(norm(value)).holds;

/**
 * Guards around whichever model is configured:
 *
 * 1. A tapped choice button or a score, in digits or as a word, is already an exact
 *    answer: there is nothing to interpret, and a small model sometimes fails to
 *    take a plain "Yes". Those turns are answered deterministically, without the model.
 * 2. Everything else goes to the real provider, then its output is checked. A
 *    small model can copy an earlier answer into the wrong field (the report
 *    then shows e.g. Allergies = "Some dizziness" under the quote "No allergies
 *    that I know of"). Such a copy is dropped.
 * 3. If nothing valid is left for a free-text question, the patient's own words
 *    are recorded verbatim: always faithful, never silently lost. Only when the
 *    model says that they do not answer the question is that left to the caller.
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

/** A model can copy a score as the word it heard; the report needs the number. */
function withScore({ question, allowedSlots }: ExtractionRequest) {
  const isScale = (slot: SlotUpdate["slot"]) =>
    (slot === question.slot && question.kind === "scale") ||
    allowedSlots.some((entry) => entry.key === slot && entry.kind === "scale");
  return (update: SlotUpdate): SlotUpdate => {
    if (typeof update.value !== "string" || !isScale(update.slot)) return update;
    const value = scoreOf(update.value);
    return value === null ? update : { ...update, value };
  };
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

  const text = request.utterance.trim();
  const utterance = norm(text);
  const reply = plainReply(utterance);
  // A list or a duration can hold the patient's words; a score or a choice cannot.
  const takesWords = !["scale", "choice"].includes(request.question.kind);

  // Drop (a) a blank value, which is not an answer, and (b) a value that equals
  // another slot's earlier answer and that the patient did not say this turn.
  // The same slot read again is not such a copy: it tells the caller that the
  // patient spoke about that, and not about the question.
  const updates = result.updates.map(withScore(request)).flatMap((update) => {
    const value = norm(
      Array.isArray(update.value) ? update.value.join(", ") : update.value,
    );
    if (value.length === 0) return [];
    // A bare yes or no answers what was asked and nothing else. Filed under another
    // line as well, that line would never be asked.
    const asked = update.slot === request.question.slot;
    const quoted = plainReply(norm(update.quote));
    const isReply = request.task !== "extract_all";
    if (!asked && namesNothing(norm(update.quote), isReply)) return [];
    const copied = request.alreadyProvided.some(
      (entry) => entry.slot !== update.slot && norm(entry.value) === value,
    );
    if (!copied) return [update];
    const { start, only } = plainReply(value);
    if (start === "other" || !only) return utterance.includes(value) ? [update] : [];
    // Many questions share a plain yes or no, so an equal one is no copy when it is
    // all the patient said. With more words it can hide something, such as the one
    // allergy they named after a "no". Their own words are the answer then.
    if (reply.only && reply.start === start) return [update];
    return quoted.holds && asked && takesWords
      ? [{ ...update, value: text, quote: text }]
      : [];
  });

  // A bare yes or no, and not knowing, answer what was asked, whatever the model says.
  const plain = (reply.start !== "other" && reply.only) || NOT_KNOWN.test(text);
  const answered = result.answered === false && plain ? true : result.answered;
  const said = answered === undefined ? {} : { answered };
  if (updates.length === 0 && takesWords && text && answered !== false) {
    return {
      intent: "answer",
      ...said,
      updates: [{ slot: request.question.slot, value: text, quote: text }],
    };
  }

  return { ...result, ...said, updates };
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

  if (question.kind === "scale") {
    const value = scoreOf(text);
    if (value !== null) {
      return { intent: "answer", updates: [{ slot: question.slot, value, quote: text }] };
    }
  }

  return null;
}
