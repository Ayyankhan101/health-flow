import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, notInArray, or } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  reportVersion,
  slotValue,
  symptomSubmission,
  utterance,
} from "@/db/schema";
import { decryptString, encryptString } from "@/lib/crypto";
import {
  BANK_VERSION,
  evaluateRedFlagsAnyLanguage,
  findUnsafeContent,
  getSlot,
  OWN_SLOTS,
  doctorTemplate,
  intakeTemplateFor,
  isLocale,
  wordsOnly,
  type DoctorQuestion,
  type ExtractionResult,
  type Locale,
  type QuestionDefinition,
  type SlotAnswer,
  type SlotKey,
  type SpecialtyName,
  type TemplateDefinition,
} from "@/packages/clinical-protocol";
import {
  applyTurn,
  initialState,
  reopenQuestion,
  templateOf,
  type EngineState,
} from "@/packages/interview-engine";
import {
  ExactAnswerLlmProvider,
  FakeLlmProvider,
  createLlmProvider,
  holdsYesOrNo,
  namesSomething,
  saysNumber,
  type ExtractionRequest,
  type LlmProvider,
} from "@/packages/llm";
import { assembleReport } from "@/packages/report";
import {
  STT_LANGUAGE_CODE,
  createSpeechProvider,
  type SpeechProvider,
} from "@/packages/speech";
import { appointmentForReport } from "./appointments";
import { holdActivePatient, holdPatient } from "./accounts";
import { appendAudit, appendAuditTx, type Tx } from "./audit";
import { activeConsent, holdConsent } from "./consent";
import { AppError, uniqueViolation } from "./errors";
import { questionSetOf, templateOfSubmission } from "./questions";
import { consumeRateLimit, giveBackRate, takeRate } from "./rate-limit";
import { assertVerified } from "./verification";
import { reportPass } from "./report-pass";
import {
  deleteSubmissions,
  lockReport,
  ownSubmission,
  redFlagFor,
  writeVersion,
  type RedFlag,
  type ReportContent,
} from "./reports";

export const MAX_DESCRIPTION = 3000;
export const MAX_ANSWER = 1000;
// Sent as base64 JSON; Vercel refuses request bodies over 4.5 MB.
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const DAY_SECONDS = 24 * 60 * 60;
const AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
]);
const ANY_DIGIT = /[0-9۰-۹٠-٩]/;

export interface Draft {
  submissionId: string;
  status: "in_progress" | "ready";
  /** When the patient began, as an ISO time: the draft reaches the browser as JSON. */
  startedAt: string;
  locale: Locale;
  /** The type of doctor the questions are for, or null for the common ones only. */
  specialty: SpecialtyName | null;
  question: { id: string; slot: SlotKey; text: Record<Locale, string> } | null;
  /** Which question this is, out of how many; null once nothing is left to ask. */
  progress: { number: number; total: number } | null;
  /** The last answer was about something else, so the same question is asked again. */
  askedAgain: boolean;
  redFlag: RedFlag | null;
  description: string;
  /** The report as it stands: the one the patient checks and sends at the end. */
  summary: ReportContent;
  /** Saves the finished summary and opens it afterwards; null while questions are left. */
  pass: string | null;
}

interface StoredAnswer {
  value: SlotAnswer["value"];
  quote?: string;
}

async function requireConsent(patientId: string) {
  const consent = await activeConsent(patientId);
  if (!consent) throw new AppError("consent_required", 403);
  return consent;
}

async function limitModelCalls(patientId: string): Promise<void> {
  await takeRate(`intake:${patientId}`, 40, 600);
}

/**
 * The questions for this patient. The booked doctor decides them, with a list of their
 * own or by their field; without a booking, the type of doctor the patient picked does.
 * Where the page does not know the booking, a rewritten draft keeps the list it had.
 */
async function questionsFor(
  patientId: string,
  input: { appointmentId?: string; specialty?: string; replaces?: string },
): Promise<{ template: TemplateDefinition; own: DoctorQuestion[] | null }> {
  const booked = input.appointmentId
    ? await appointmentForReport(patientId, input.appointmentId)
    : null;
  const base = intakeTemplateFor(booked?.specialty ?? input.specialty ?? null);
  const own = booked
    ? await questionSetOf(booked.doctorId)
    : input.replaces
      ? await listOfOpenDraft(patientId, base.id)
      : null;
  return { template: doctorTemplate(base, own), own };
}

/**
 * The doctor's list of the patient's open draft, unless they now pick another field. A
 * patient has one open draft, and a page can still name the one before it.
 */
async function listOfOpenDraft(patientId: string, templateId: string) {
  const [draft] = await db
    .select({ questions: symptomSubmission.questions })
    .from(symptomSubmission)
    .where(
      and(
        eq(symptomSubmission.patientId, patientId),
        eq(symptomSubmission.templateId, templateId),
        inArray(symptomSubmission.status, ["in_progress", "ready"]),
      ),
    );
  return draft?.questions ?? null;
}

/** What the description left out, in the order the doctor needs it. */
function followUps(state: EngineState): QuestionDefinition[] {
  const template = templateOf(state)!;
  return template.completionSlots.flatMap(
    (slot) =>
      template.questions.find(
        (question) =>
          question.slot === slot &&
          !state.answers[slot] &&
          !state.askedQuestionIds.includes(question.id),
      ) ?? [],
  );
}

/** Which question this is, out of how many. The opening one does not count. */
function progressOf(
  state: EngineState,
  question: QuestionDefinition,
): { number: number; total: number } {
  const number = state.askedQuestionIds.length;
  // One being changed can be a line that is never asked by itself.
  const after = followUps(state).filter((entry) => entry.id !== question.id);
  return { number, total: number + after.length };
}

function extractionRequest(
  state: EngineState,
  question: QuestionDefinition,
  text: string,
  task?: ExtractionRequest["task"],
): ExtractionRequest {
  const locale = state.locale;
  return {
    ...(task ? { task } : {}),
    utterance: text,
    locale,
    templateId: state.templateId,
    question: {
      id: question.id,
      slot: question.slot,
      kind: getSlot(question.slot)!.kind,
      text: question.text[locale],
      choices: (question.choices ?? []).map((choice) => ({
        value: choice.value,
        label: choice.label[locale],
      })),
    },
    allowedSlots: templateOf(state)!
      .questions.filter((entry) => !entry.retired || entry.id === question.id)
      .map((entry) => ({
        key: entry.slot,
        kind: getSlot(entry.slot)!.kind,
        asks: entry.text.en,
        options: (getSlot(entry.slot)!.options ?? []).map((option) => ({
          value: option.value,
          label: option.label[locale],
        })),
      })),
    alreadyProvided: Object.values(state.answers)
      .filter((answer) => answer.status === "provided")
      .map((answer) => ({ slot: answer.slot, value: String(answer.value) })),
  };
}

/** A vendor outage never stops an intake: the offline reader takes over. */
async function extract(
  provider: LlmProvider,
  request: ExtractionRequest,
): Promise<ExtractionResult> {
  try {
    return await provider.extract(request);
  } catch (error) {
    console.error(
      "llm extraction failed",
      error instanceof Error ? error.name : "unknown",
    );
    return new ExactAnswerLlmProvider(new FakeLlmProvider()).extract(request);
  }
}

/** What a doctor must not read a false "none" about. */
const NEVER_ASSUMED: readonly SlotKey[] = [
  "current_medicines",
  "allergies",
  "past_conditions",
  "prior_consultation",
];

/**
 * The lines a model filed with no more than a yes or a no, while the patient was asked
 * something else and will not be asked this. What the "no" was about cannot be told from
 * the words in every language, so such a line stays "not asked", also when it was right:
 * "none" then always means that the patient answered that question. A line that does have
 * its own question keeps it, unless the same words fill another line too: one "nothing
 * else" would answer them all, and none would be asked.
 */
const guessedNone = (
  updates: ExtractionResult["updates"],
  asked: SlotKey,
  ownQuestion: readonly SlotKey[],
): ExtractionResult["updates"] =>
  updates.filter(
    ({ slot, value, quote }) =>
      slot !== asked &&
      NEVER_ASSUMED.includes(slot) &&
      !namesSomething(value) &&
      (!ownQuestion.includes(slot) ||
        updates.some(
          (other) => other.slot !== slot && wordsOnly(other.quote) === wordsOnly(quote),
        )),
  );

/** Drops what a model may not add: an unsupported score, or a name of its own. */
function trustworthy(updates: ExtractionResult["updates"]): ExtractionResult["updates"] {
  return updates
    .filter(
      (update) =>
        update.slot !== "severity" ||
        ANY_DIGIT.test(update.quote) ||
        saysNumber(update.quote, update.value),
    )
    .map((update) =>
      findUnsafeContent(String(update.value)) && !findUnsafeContent(update.quote)
        ? { ...update, value: update.quote }
        : update,
    );
}

/** Files the patient's own words as the answer when nothing else could be read. */
function verbatim(
  state: EngineState,
  question: QuestionDefinition,
  text: string,
  utteranceId: string,
): EngineState {
  if (state.answers[question.slot]) return state;
  return {
    ...state,
    askedQuestionIds: [...new Set([...state.askedQuestionIds, question.id])],
    answers: {
      ...state.answers,
      [question.slot]: {
        slot: question.slot,
        value: text,
        status: "provided",
        sourceUtteranceId: utteranceId,
        confidence: 1,
        quote: text,
      },
    },
  };
}

async function loadState(
  submission: typeof symptomSubmission.$inferSelect,
  executor: Tx | typeof db = db,
): Promise<EngineState> {
  const rows = await executor
    .select()
    .from(slotValue)
    .where(eq(slotValue.submissionId, submission.id));
  const answers: EngineState["answers"] = {};
  for (const row of rows) {
    const stored = JSON.parse(decryptString(row.answerCipher)) as StoredAnswer;
    answers[row.slotKey] = {
      slot: row.slotKey as SlotKey,
      value: stored.value,
      quote: stored.quote,
      status: row.status,
      sourceUtteranceId: row.sourceUtteranceId,
      confidence: row.status === "provided" ? 1 : 0,
    };
  }
  return {
    templateId: submission.templateId,
    template: templateOfSubmission(submission),
    locale: submission.locale,
    answers,
    askedQuestionIds: submission.askedQuestionIds,
    attempts: {},
    status: "in_progress",
  };
}

async function spoken(executor: Tx | typeof db, submissionId: string) {
  const rows = await executor
    .select()
    .from(utterance)
    .where(eq(utterance.submissionId, submissionId))
    .orderBy(asc(utterance.seq));
  return rows.map((row) => ({
    id: row.id,
    seq: row.seq,
    text: decryptString(row.textCipher),
  }));
}

async function wasAnsweredBefore(submissionId: string, questionId: string) {
  const [row] = await db
    .select({ id: utterance.id })
    .from(utterance)
    .where(
      and(eq(utterance.submissionId, submissionId), eq(utterance.questionId, questionId)),
    )
    .limit(1);
  return Boolean(row);
}

/** The report these answers make. The doctor reads English, so its values are too. */
function reportContent(
  state: EngineState,
  utterances: Awaited<ReturnType<typeof spoken>>,
  redFlag: RedFlag | null,
): ReportContent {
  const report = assembleReport({ state, locale: "en", utterances, redFlag });
  const { questions } = templateOf(state)!;
  const asked = new Set(
    questions
      .filter((question) => state.askedQuestionIds.includes(question.id))
      .map((question) => question.slot),
  );
  const own = questions.filter((question) =>
    (OWN_SLOTS as readonly SlotKey[]).includes(question.slot),
  );
  return {
    templateId: state.templateId,
    locale: state.locale,
    items: report.sections
      .filter((section) => section.section !== "G")
      .flatMap((section) => section.items)
      .map((item) => ({
        slot: item.slot as SlotKey,
        value: item.status === "provided" ? item.value : null,
        quote: state.answers[item.slot]?.quote ?? null,
        status: item.status,
        verified: item.verified,
        by: "ai",
        ...(item.status === "not_provided" &&
          !asked.has(item.slot as SlotKey) && { asked: false }),
      })),
    originalWords: utterances.map((entry) => entry.text),
    redFlag,
    bankVersion: BANK_VERSION,
    ...(own.length > 0 && {
      questionTexts: Object.fromEntries(
        own.map((question) => [question.slot, question.text]),
      ),
    }),
  };
}

/** Saves the answers so far; once nothing is left to ask, writes the AI draft. */
async function persist(
  tx: Tx,
  submissionId: string,
  state: EngineState,
  redFlag: RedFlag | null,
  ready: boolean,
): Promise<void> {
  await tx.delete(slotValue).where(eq(slotValue.submissionId, submissionId));
  const answers = Object.values(state.answers);
  if (answers.length > 0) {
    await tx.insert(slotValue).values(
      answers.map((answer) => ({
        submissionId,
        slotKey: answer.slot,
        status: answer.status,
        answerCipher: encryptString(
          JSON.stringify({
            value: answer.value,
            quote: answer.quote,
          } satisfies StoredAnswer),
        ),
        sourceUtteranceId: answer.sourceUtteranceId,
      })),
    );
  }
  if (!ready) return;

  const content = reportContent(state, await spoken(tx, submissionId), redFlag);
  await writeVersion(tx, submissionId, "ai", null, content);
}

async function draftView(submissionId: string): Promise<Draft> {
  const [submission] = await db
    .select()
    .from(symptomSubmission)
    .where(eq(symptomSubmission.id, submissionId));
  const state = await loadState(submission!);
  const utterances = await spoken(db, submissionId);
  const template = templateOf(state)!;
  const question = template.questions.find(
    (entry) => entry.id === submission!.currentQuestionId,
  );
  const redFlag = redFlagFor(submission!.redFlagRuleId);
  return {
    submissionId,
    specialty: template.specialty ?? null,
    progress: question ? progressOf(state, question) : null,
    askedAgain: question ? await wasAnsweredBefore(submissionId, question.id) : false,
    status: submission!.status === "in_progress" ? "in_progress" : "ready",
    startedAt: submission!.createdAt.toISOString(),
    locale: submission!.locale,
    question: question
      ? { id: question.id, slot: question.slot, text: question.text }
      : null,
    redFlag,
    description: utterances[0]?.text ?? "",
    summary: reportContent(state, utterances, redFlag),
    pass:
      submission!.status === "ready"
        ? reportPass(submission!.patientId, submissionId)
        : null,
  };
}

/** The draft the patient left off, when they come back to it. */
export async function currentDraft(patientId: string): Promise<Draft | null> {
  const [row] = await db
    .select({ id: symptomSubmission.id })
    .from(symptomSubmission)
    .where(
      and(
        eq(symptomSubmission.patientId, patientId),
        inArray(symptomSubmission.status, ["in_progress", "ready"]),
      ),
    )
    .orderBy(desc(symptomSubmission.createdAt))
    .limit(1);
  if (!row) return null;
  await appendAudit({
    actorType: "patient",
    actorId: patientId,
    action: "intake.viewed",
    subjectType: "symptom_submission",
    subjectId: row.id,
  });
  return draftView(row.id);
}

/**
 * What the warning check reads: the patient's words, and the lines made from them. The
 * English of "seene mein bahut dard" names chest pain in words the rules know.
 */
const withReading = (text: string, answers: Record<string, SlotAnswer>) =>
  [text, ...Object.values(answers).map((answer) => answer.value ?? "")].join("\n");

/** Reads the patient's whole description and works out what is still missing. */
export async function startIntake(
  patientId: string,
  input: {
    description: string;
    locale: string;
    /** The visit these answers are for, when the patient came from booking. */
    appointmentId?: string;
    /** The type of doctor the patient picked, used when there is no visit. */
    specialty?: string;
    /** The draft whose first words the patient rewrote. Only its warning is kept. */
    replaces?: string;
  },
  provider: LlmProvider = createLlmProvider(),
): Promise<Draft> {
  const { locale } = input;
  if (typeof locale !== "string" || !isLocale(locale))
    throw new AppError("invalid_locale");
  const text = typeof input.description === "string" ? input.description.trim() : "";
  if (!text) throw new AppError("empty_description");
  if (text.length > MAX_DESCRIPTION) throw new AppError("description_too_long");
  await assertVerified(patientId);
  await requireConsent(patientId);
  await limitModelCalls(patientId);

  const { template, own } = await questionsFor(patientId, input);
  const opening = template.questions.find((entry) => entry.slot === "chief_complaint")!;
  const utteranceId = randomUUID();
  let state = initialState(template.id, locale, template);
  const result = await extract(
    provider,
    extractionRequest(state, opening, text, "extract_all"),
  );
  const guessed = guessedNone(result.updates, opening.slot, template.completionSlots);
  state = applyTurn(state, {
    questionId: opening.id,
    utteranceId,
    utteranceText: text,
    extraction: {
      intent: "answer",
      updates: trustworthy(result.updates.filter((update) => !guessed.includes(update))),
    },
  });
  state = verbatim(state, opening, text, utteranceId);

  const raised = redFlagFor(
    evaluateRedFlagsAnyLanguage(
      withReading(text, state.answers),
      locale,
      Object.values(state.answers),
    )?.id ?? null,
  );

  const submissionId = await db
    .transaction(async (tx) => {
      await holdActivePatient(tx, patientId);
      const open = and(
        eq(symptomSubmission.patientId, patientId),
        inArray(symptomSubmission.status, ["in_progress", "ready"]),
      );
      // Only while it is still a draft: it can have been saved in another tab.
      const [old] = await tx
        .select({ id: symptomSubmission.id, ruleId: symptomSubmission.redFlagRuleId })
        .from(symptomSubmission)
        .where(open)
        .for("update");
      // The consent may have been withdrawn while the AI read the words.
      const held = await holdConsent(tx, patientId);
      // Rewriting the words does not take back the warning they raised, also when
      // another tab rewrote them first and this one still names the draft before.
      const before = old && input.replaces ? redFlagFor(old.ruleId) : null;
      const redFlag = before && raised?.severity !== "emergency" ? before : raised;
      if (old && old.id === input.replaces) {
        await deleteSubmissions(tx, eq(symptomSubmission.id, old.id));
        await auditRemoval(tx, patientId, old.id);
      }
      const question =
        redFlag?.severity === "emergency" ? null : (followUps(state)[0] ?? null);
      await tx
        .update(symptomSubmission)
        .set({ status: "discarded", updatedAt: new Date() })
        .where(open);
      const [row] = await tx
        .insert(symptomSubmission)
        .values({
          patientId,
          consentRecordId: held.id,
          templateId: template.id,
          questions: own,
          locale,
          status: question ? "in_progress" : "ready",
          currentQuestionId: question?.id ?? null,
          askedQuestionIds: state.askedQuestionIds,
          redFlagRuleId: redFlag?.ruleId ?? null,
        })
        .returning({ id: symptomSubmission.id });
      await tx.insert(utterance).values({
        id: utteranceId,
        submissionId: row!.id,
        consentRecordId: held.id,
        seq: 1,
        textCipher: encryptString(text),
        locale,
        questionId: opening.id,
      });
      await persist(tx, row!.id, state, redFlag, !question);
      await appendAuditTx(tx, {
        actorType: "patient",
        actorId: patientId,
        action: "intake.started",
        subjectType: "symptom_submission",
        subjectId: row!.id,
      });
      return row!.id;
    })
    .catch((error: unknown) => {
      if (uniqueViolation(error)) throw new AppError("draft_conflict", 409);
      throw error;
    });

  return draftView(submissionId);
}

/** The question the patient has to answer now. `onScreen` is the id of the one they see. */
export async function openQuestion(
  patientId: string,
  submissionId: string,
  onScreen?: string,
) {
  const submission = await ownSubmission(patientId, submissionId);
  const question = templateOfSubmission(submission).questions.find(
    (entry) => entry.id === submission.currentQuestionId,
  );
  if (submission.status !== "in_progress" || !question) {
    throw new AppError("not_in_progress", 409);
  }
  // Another tab moved on: the page shows a question that is no longer open.
  if (onScreen && onScreen !== question.id) throw new AppError("stale_question", 409);
  return { submission, question };
}

/** One follow-up answered or skipped. A skipped item shows as missing. */
export async function answerFollowUp(
  patientId: string,
  submissionId: string,
  /** `question` is the id of the one on the patient's screen. */
  input: { text?: string; skip?: boolean; question?: string },
  provider: LlmProvider = createLlmProvider(),
): Promise<Draft> {
  await requireConsent(patientId);
  const { submission, question } = await openQuestion(
    patientId,
    submissionId,
    input.question,
  );

  const skip = input.skip === true;
  const text = !skip && typeof input.text === "string" ? input.text.trim() : "";
  if (!skip && !text) throw new AppError("empty_answer");
  if (text.length > MAX_ANSWER) throw new AppError("answer_too_long");

  const utteranceId = randomUUID();
  let state = await loadState(submission);
  let extraction: ExtractionResult = { intent: "skip", updates: [] };
  let answered = true;
  let offTopic = false;
  let guessed: ExtractionResult["updates"] = [];
  if (!skip) {
    await limitModelCalls(patientId);
    const result = await extract(provider, extractionRequest(state, question, text));
    if (result.intent !== "skip" && result.intent !== "stop") {
      const answer = result.updates.find((update) => update.slot === question.slot);
      // A model can say that the question was answered and still file only the rest.
      answered = answer !== undefined || result.answered === true;
      offTopic = result.answered === false;
      // The words that answer this question fill no line that has its own question: a
      // model can spread one "nothing at all" over several, and those would then never
      // be asked. A line without a question keeps what they name, but not a mere "no".
      const spent = answered ? wordsOnly(answer?.quote ?? text) : undefined;
      const ownQuestion = templateOf(state)!.completionSlots;
      const spread = ({ slot, value, quote }: (typeof result.updates)[number]) =>
        wordsOnly(quote) === spent &&
        (ownQuestion.includes(slot) ||
          (!NEVER_ASSUMED.includes(slot) && holdsYesOrNo(value)));
      const read = result.updates.filter(
        (update) => update === answer || !spread(update),
      );
      guessed = guessedNone(read, question.slot, ownQuestion);
      extraction = {
        intent: "answer",
        updates: trustworthy(read.filter((update) => !guessed.includes(update))),
      };
    }
  }
  // Read on its own first: what was said, whether or not that line was filled before.
  const heard = applyTurn(initialState(state.templateId, state.locale, state.template), {
    questionId: question.id,
    utteranceId,
    utteranceText: text,
    extraction,
  }).answers;
  // The patient spoke about something else, so ask once more. The second time, and
  // whenever the model could not read them at all, their words are the answer.
  const askAgain =
    !answered &&
    (offTopic || guessed.length > 0 || Object.keys(heard).length > 0) &&
    !(await wasAnsweredBefore(submission.id, question.id));
  const taken = Object.values(heard).filter(
    (answer) =>
      answer.slot === question.slot || state.answers[answer.slot]?.status !== "provided",
  );
  state = {
    ...state,
    answers: {
      ...state.answers,
      ...Object.fromEntries(taken.map((answer) => [answer.slot, answer])),
    },
  };
  if (!askAgain) {
    state = {
      ...state,
      askedQuestionIds: [...new Set([...state.askedQuestionIds, question.id])],
    };
    if (!skip) state = verbatim(state, question, text, utteranceId);
  }

  let redFlag = redFlagFor(submission.redFlagRuleId);
  if (!skip && redFlag?.severity !== "emergency") {
    const found = evaluateRedFlagsAnyLanguage(
      withReading(text, heard),
      submission.locale,
      Object.values(state.answers),
    );
    if (found) redFlag = redFlagFor(found.id);
  }
  const next =
    redFlag?.severity === "emergency"
      ? null
      : askAgain
        ? question
        : (followUps(state)[0] ?? null);

  await db.transaction(async (tx) => {
    await holdActivePatient(tx, patientId);
    // Two tabs on one draft: only the first one counts. This reply was read together
    // with the answers of that moment, so any change since makes it out of date.
    const [locked] = await tx
      .select()
      .from(symptomSubmission)
      .where(eq(symptomSubmission.id, submission.id))
      .for("update");
    if (locked?.updatedAt.getTime() !== submission.updatedAt.getTime()) {
      throw new AppError("stale_question", 409);
    }
    // The consent may have been withdrawn while the AI read the answer.
    const held = await holdConsent(tx, patientId);
    if (!skip) {
      const previous = await spoken(tx, submission.id);
      await tx.insert(utterance).values({
        id: utteranceId,
        submissionId: submission.id,
        consentRecordId: held.id,
        // Not the count: changing an answer can have removed one in the middle.
        seq: (previous.at(-1)?.seq ?? 0) + 1,
        textCipher: encryptString(text),
        locale: submission.locale,
        questionId: question.id,
      });
    }
    await tx
      .update(symptomSubmission)
      .set({
        status: next ? "in_progress" : "ready",
        currentQuestionId: next?.id ?? null,
        askedQuestionIds: state.askedQuestionIds,
        redFlagRuleId: redFlag?.ruleId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(symptomSubmission.id, submission.id));
    await persist(tx, submission.id, state, redFlag, !next);
  });

  return draftView(submission.id);
}

/**
 * Asks one question again and forgets what was said to it, so a mistake does not
 * stay in the summary. Only before the first save: after it, asking again would
 * lose the patient's own corrections, so the line itself is edited instead.
 */
export async function changeAnswer(
  patientId: string,
  submissionId: string,
  slot: string,
): Promise<Draft> {
  const own = await ownSubmission(patientId, submissionId);
  const { id } = own;
  const question = templateOfSubmission(own).questions.find(
    (entry) => entry.slot === slot,
  );
  // The whole intake starts from the main problem: that one is edited, not re-asked.
  if (!question || slot === "chief_complaint") throw new AppError("invalid_field");

  await db.transaction(async (tx) => {
    await holdActivePatient(tx, patientId);
    const [submission] = await tx
      .select()
      .from(symptomSubmission)
      .where(eq(symptomSubmission.id, id))
      .for("update");
    if (!submission) throw new AppError("not_found", 404);
    if (
      submission.submittedAt ||
      (submission.status !== "in_progress" && submission.status !== "ready")
    ) {
      throw new AppError("already_saved", 409);
    }

    const before = await loadState(submission, tx);
    const { state } = reopenQuestion(before, question.id);
    await persist(tx, id, state, redFlagFor(submission.redFlagRuleId), false);

    // Said to this question, or behind its answer.
    const source = before.answers[slot]?.sourceUtteranceId;
    const toThis = eq(utterance.questionId, question.id);
    const stillUsed = Object.values(state.answers).flatMap(
      (answer) => answer.sourceUtteranceId ?? [],
    );
    await tx
      .delete(utterance)
      .where(
        and(
          eq(utterance.submissionId, id),
          source ? or(toThis, eq(utterance.id, source)) : toThis,
          notInArray(utterance.id, stillUsed),
        ),
      );
    // What another line rests on stays, but no longer counts as a try at this one.
    await tx
      .update(utterance)
      .set({ questionId: null })
      .where(and(eq(utterance.submissionId, id), toThis));
    // Nobody has saved it, so these are the AI's alone and quote the old words.
    await tx.delete(reportVersion).where(eq(reportVersion.submissionId, id));
    await tx
      .update(symptomSubmission)
      .set({
        status: "in_progress",
        currentQuestionId: question.id,
        askedQuestionIds: state.askedQuestionIds,
        updatedAt: new Date(),
      })
      .where(eq(symptomSubmission.id, id));
    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: patientId,
      action: "intake.answer_reopened",
      subjectType: "symptom_submission",
      subjectId: id,
    });
  });
  return draftView(id);
}

const auditRemoval = (tx: Tx, patientId: string, submissionId: string) =>
  appendAuditTx(tx, {
    actorType: "patient",
    actorId: patientId,
    action: "intake.removed",
    subjectType: "symptom_submission",
    subjectId: submissionId,
  });

/**
 * Deletes answers no doctor has had, for good. It needs no permission: a patient
 * who took theirs back can still remove their words.
 */
export async function removeDraft(
  patientId: string,
  submissionId: string,
): Promise<void> {
  const { id } = await ownSubmission(patientId, submissionId);
  await db.transaction(async (tx) => {
    await holdPatient(tx, patientId);
    await lockReport(tx, id, "update");
    // A cancelled visit counts too: its doctor may have read them.
    const [held] = await tx
      .select({ id: appointment.id })
      .from(appointment)
      .where(eq(appointment.submissionId, id))
      .limit(1);
    if (held) throw new AppError("already_sent", 409);
    await deleteSubmissions(tx, eq(symptomSubmission.id, id));
    await auditRemoval(tx, patientId, id);
  });
}

/**
 * Turns a recorded clip into text for the patient to check and edit. Nothing is
 * stored until they send it through the normal path.
 */
export async function transcribeClip(
  patientId: string,
  input: { audio: string; contentType: string; locale: string },
  speech?: SpeechProvider,
): Promise<{ text: string }> {
  await requireConsent(patientId);
  const limit = await consumeRateLimit(`transcribe:${patientId}`, 20, 60);
  if (!limit.allowed) throw new AppError("rate_limited", 429);

  const contentType = String(input.contentType ?? "")
    .split(";")[0]!
    .trim()
    .toLowerCase();
  const bytes = Buffer.from(String(input.audio ?? ""), "base64");
  if (
    !AUDIO_TYPES.has(contentType) ||
    bytes.length === 0 ||
    bytes.length > MAX_AUDIO_BYTES
  ) {
    throw new AppError("invalid_audio");
  }
  // Each clip is paid for. An intake with every answer spoken twice takes about twenty.
  const dayKey = `transcribe-day:${patientId}`;
  const day = await consumeRateLimit(dayKey, 60, DAY_SECONDS);
  if (!day.allowed) throw new AppError("voice_limit", 429);
  const locale = isLocale(input.locale) ? input.locale : "en";

  let heard: string;
  try {
    // Built here, so a wrong setting is logged by name like any other failure.
    const result = await (speech ?? createSpeechProvider()).transcribe({
      audio: new Uint8Array(bytes),
      contentType,
      language: STT_LANGUAGE_CODE[locale],
    });
    heard = result.text.trim();
  } catch (error) {
    // The vendor's refusal only: never the clip or the words.
    console.error("transcribe failed:", error instanceof Error ? error.message : error);
    await giveBackRate(dayKey, DAY_SECONDS);
    throw new AppError("transcribe_failed", 502);
  }
  // Silence: say so, rather than ask the patient to check an empty box.
  if (!heard) throw new AppError("transcribe_failed", 422);
  return { text: heard };
}
