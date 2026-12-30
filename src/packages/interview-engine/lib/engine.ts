import {
  getSlot,
  getTemplate,
  normalizeText,
  type ExtractionResult,
  type Locale,
  type QuestionDefinition,
  type SlotAnswer,
  type SlotKey,
  type TemplateDefinition,
} from "@/packages/clinical-protocol";

export interface EngineState {
  templateId: string;
  /** The questions of this interview, when they are not simply those of `templateId`. */
  template?: TemplateDefinition;
  locale: Locale;
  answers: Record<string, SlotAnswer>;
  askedQuestionIds: string[];
  attempts: Record<string, number>;
  status: "in_progress" | "completed" | "abandoned" | "escalated";
}

export interface ApplyTurnInput {
  questionId: string;
  utteranceId: string;
  utteranceText: string;
  extraction: ExtractionResult;
}

/** After this many turns without a usable answer, the slot is marked not provided. */
export const MAX_ATTEMPTS_PER_QUESTION = 2;

/** The questions of this interview. */
export function templateOf(state: EngineState): TemplateDefinition | undefined {
  return state.template ?? getTemplate(state.templateId);
}

export function initialState(
  templateId: string,
  locale: Locale,
  template?: TemplateDefinition,
): EngineState {
  if (!getTemplate(templateId)) {
    throw new Error(`Unknown interview template: ${templateId}`);
  }
  return {
    templateId,
    ...(template && { template }),
    locale,
    answers: {},
    askedQuestionIds: [],
    attempts: {},
    status: "in_progress",
  };
}

function answerValue(answer: SlotAnswer): string[] {
  if (answer.value === null) return [];
  return Array.isArray(answer.value) ? answer.value.map(String) : [String(answer.value)];
}

export function askIfSatisfied(
  question: QuestionDefinition,
  answers: Record<string, SlotAnswer>,
): boolean {
  if (!question.askIf) return true;
  const controller = answers[question.askIf.slot];
  if (!controller || controller.status !== "provided") return false;
  if (question.askIf.hasValue === false) return false;
  if (question.askIf.equals) {
    const values = answerValue(controller).map((value) => value.toLowerCase());
    return question.askIf.equals.some((value) => values.includes(value.toLowerCase()));
  }
  return true;
}

export function candidateQuestions(state: EngineState): QuestionDefinition[] {
  const template = templateOf(state);
  if (!template) return [];
  return template.questions
    .filter((question) => !question.retired && state.answers[question.slot] === undefined)
    .filter((question) => !state.askedQuestionIds.includes(question.id))
    .filter((question) => askIfSatisfied(question, state.answers))
    .sort((a, b) => a.priority - b.priority);
}

export function nextQuestion(state: EngineState): QuestionDefinition | null {
  if (state.status !== "in_progress") return null;
  return candidateQuestions(state)[0] ?? null;
}

function groundedQuote(quote: string | undefined, utterance: string): boolean {
  if (!quote || quote.trim().length === 0) return false;
  // Compare without terminal punctuation: models hand back the quote as a
  // finished sentence ("stomach pain.") while the patient typed it bare.
  // The wording still has to be the patient's own — only the decoration is
  // ignored, so a fabricated value stays rejected.
  const strip = (text: string) => normalizeText(text).replace(/[.,;:!?،۔…"'“”‘’]+$/g, "");
  const normalizedQuote = strip(quote);
  if (normalizedQuote.length === 0) return false;
  return strip(utterance).includes(normalizedQuote);
}

function normalizeValue(slot: SlotKey, value: SlotAnswer["value"]): SlotAnswer["value"] {
  const slotDefinition = getSlot(slot);
  if (value === null) return null;

  if (slotDefinition?.kind === "scale") {
    const numeric = typeof value === "number" ? value : Number.parseFloat(String(value));
    if (Number.isNaN(numeric)) return null;
    return Math.min(10, Math.max(0, Math.round(numeric)));
  }

  if (Array.isArray(value)) {
    const cleaned = value.map((entry) => String(entry).trim()).filter(Boolean);
    return Array.from(new Set(cleaned));
  }

  const text = String(value).trim();
  return text.length > 0 ? text : null;
}

function recordAnswer(
  state: EngineState,
  slot: SlotKey,
  value: SlotAnswer["value"],
  status: SlotAnswer["status"],
  sourceUtteranceId: string | null,
  quote?: string,
): EngineState {
  return {
    ...state,
    answers: {
      ...state.answers,
      [slot]: {
        slot,
        value,
        status,
        sourceUtteranceId,
        confidence: status === "provided" ? 1 : 0,
        ...(quote ? { quote } : {}),
      },
    },
  };
}

/**
 * Applies one patient turn. Every accepted value must quote the patient's own
 * wording; anything the model cannot ground is dropped rather than trusted.
 */
export function applyTurn(state: EngineState, input: ApplyTurnInput): EngineState {
  if (state.status !== "in_progress") return state;

  const template = templateOf(state);
  const question = template?.questions.find((entry) => entry.id === input.questionId);
  if (!question) return state;

  const { extraction } = input;

  if (extraction.intent === "stop") {
    return { ...state, status: "abandoned" };
  }

  let next: EngineState = {
    ...state,
    askedQuestionIds: state.askedQuestionIds.includes(question.id)
      ? state.askedQuestionIds
      : [...state.askedQuestionIds, question.id],
  };

  if (extraction.intent === "skip") {
    return recordAnswer(next, question.slot, null, "not_provided", null);
  }

  const allowedSlots = new Set(template?.questions.map((entry) => entry.slot) ?? []);
  let accepted = 0;

  for (const update of extraction.updates) {
    if (!allowedSlots.has(update.slot)) continue;
    if (!groundedQuote(update.quote, input.utteranceText)) continue;
    const value = normalizeValue(update.slot, update.value);
    if (value === null || (Array.isArray(value) && value.length === 0)) continue;
    next = recordAnswer(
      next,
      update.slot,
      value,
      "provided",
      input.utteranceId,
      update.quote.trim(),
    );
    accepted += 1;
  }

  if (accepted > 0) {
    next = {
      ...next,
      attempts: { ...next.attempts, [question.id]: 0 },
    };
    return next;
  }

  const attempts = (next.attempts[question.id] ?? 0) + 1;
  next = { ...next, attempts: { ...next.attempts, [question.id]: attempts } };

  if (attempts >= MAX_ATTEMPTS_PER_QUESTION) {
    next = recordAnswer(next, question.slot, null, "not_provided", null);
  } else {
    next = {
      ...next,
      askedQuestionIds: next.askedQuestionIds.filter((id) => id !== question.id),
    };
  }

  return next;
}

export function missingCompletionSlots(state: EngineState): SlotKey[] {
  const template = templateOf(state);
  if (!template) return [];
  return template.completionSlots.filter((slot) => {
    const answer = state.answers[slot];
    return !answer || answer.status !== "provided";
  });
}

export function isComplete(state: EngineState): boolean {
  if (state.status !== "in_progress") return state.status === "completed";
  return nextQuestion(state) === null;
}

export function answeredCount(state: EngineState): number {
  return Object.values(state.answers).filter((answer) => answer.status === "provided")
    .length;
}

export function progress(state: EngineState): { answered: number; total: number } {
  const template = templateOf(state);
  // A branch question only counts once it is asked or answered, so the bar never
  // promises a question the patient will not get.
  const counted = (template?.questions ?? []).filter(
    (question) =>
      state.answers[question.slot] !== undefined ||
      state.askedQuestionIds.includes(question.id) ||
      askIfSatisfied(question, state.answers),
  );
  const answered = counted.filter(
    (question) => state.answers[question.slot] !== undefined,
  ).length;
  return { answered, total: counted.length };
}

export interface StepBackResult {
  state: EngineState;
  /** The question to show again, or null when there is nothing to undo. */
  questionId: string | null;
  /** Slots whose stored answer must be deleted, not just dropped from state. */
  removedSlots: SlotKey[];
}

/**
 * Re-opens one question so the patient can answer it again (this also undoes a
 * Skip). The words behind the old answer go with it, and so does everything else
 * they had filled. But when they also filled a line that would not be asked again,
 * because it was asked already or never is, they stay and only this line is
 * forgotten. The other line would be lost without the patient knowing.
 */
export function reopenQuestion(state: EngineState, questionId: string): StepBackResult {
  const template = templateOf(state);
  const question = template?.questions.find((entry) => entry.id === questionId);
  if (state.status !== "in_progress" || !template || !question) {
    return { state, questionId: null, removedSlots: [] };
  }

  const stillAsked = state.askedQuestionIds.filter((id) => id !== question.id);
  const own = state.answers[question.slot];
  const source = own?.status === "provided" ? own.sourceUtteranceId : null;
  const sameWords = Object.values(state.answers)
    .filter((answer) => source && answer.sourceUtteranceId === source)
    .map((answer) => answer.slot)
    .filter((slot) => slot !== question.slot);
  const wordsStay = template.questions.some(
    (entry) =>
      sameWords.includes(entry.slot) &&
      (stillAsked.includes(entry.id) || !template.completionSlots.includes(entry.slot)),
  );
  const removedSlots: SlotKey[] = [question.slot, ...(wordsStay ? [] : sameWords)];

  const answers = { ...state.answers };
  for (const slot of removedSlots) delete answers[slot];
  const attempts = { ...state.attempts };
  delete attempts[question.id];

  return {
    state: { ...state, answers, askedQuestionIds: stillAsked, attempts },
    questionId: question.id,
    removedSlots,
  };
}

/** Re-opens the question asked last. */
export function stepBack(state: EngineState): StepBackResult {
  return reopenQuestion(state, state.askedQuestionIds.at(-1) ?? "");
}
