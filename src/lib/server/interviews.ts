import { and, asc, desc, eq, inArray, isNull, max, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  clinic,
  consentRecord,
  doctor,
  interviewSession,
  invitation,
  patient,
  redFlagEvent,
  report as reportTable,
  reportItem as reportItemTable,
  slotValue,
  utterance,
} from "@/db/schema";
import {
  EMERGENCY_COPY,
  URGENT_COPY,
  evaluateRedFlags,
  getSlot,
  getTemplate,
  isLocale,
  type Locale,
  type QuestionDefinition,
  type SlotAnswer,
} from "@/packages/clinical-protocol";
import {
  applyTurn,
  directAnswer,
  initialState,
  nextQuestion,
  progress,
  stepBack,
  type EngineState,
} from "@/packages/interview-engine";
import { assembleReport, type UtteranceRef } from "@/packages/report";
import { FakeLlmProvider, createLlmProvider } from "@/packages/llm";
import { CONSENT_VERSION, hashToken, isExpired } from "@/packages/tenancy";
import { appendAuditTx, type Tx } from "./audit";
import { createTimer, type Timer } from "./timing";

import type {
  EscalationPayload,
  InterviewViewData,
  InterviewViewResult,
  QuestionPayload,
} from "@/lib/interview-types";

export type {
  EscalationPayload,
  InterviewViewData,
  InterviewViewResult,
  QuestionPayload,
};

interface SessionContext {
  sessionId: string;
  status: string;
  locale: Locale;
  templateId: string;
  currentQuestionId: string | null;
  askedQuestionIds: string[];
  attempts: Record<string, number>;
  redFlagRuleId: string | null;
  clinicId: string;
  doctorName: string;
  clinicName: string;
  clinicPhone: string | null;
  patientName: string;
  scheduledFor: string;
  pashtoVoiceEnabled: boolean;
  retentionAudioDays: number;
  retentionTranscriptDays: number;
  invitationExpiresAt: Date;
  consumedAt: Date | null;
}

function asLocale(value: string): Locale {
  return isLocale(value) ? value : "en";
}

async function loadContext(tx: Tx, token: string): Promise<SessionContext | null> {
  const [row] = await tx
    .select({
      sessionId: interviewSession.id,
      status: interviewSession.status,
      locale: interviewSession.locale,
      templateId: interviewSession.templateId,
      currentQuestionId: interviewSession.currentQuestionId,
      askedQuestionIds: interviewSession.askedQuestionIds,
      attempts: interviewSession.attempts,
      redFlagRuleId: interviewSession.redFlagRuleId,
      clinicId: appointment.clinicId,
      doctorName: doctor.displayName,
      clinicName: clinic.name,
      clinicPhone: clinic.phone,
      patientName: patient.firstName,
      scheduledFor: appointment.scheduledFor,
      pashtoVoiceEnabled: clinic.pashtoVoiceEnabled,
      retentionAudioDays: clinic.retentionAudioDays,
      retentionTranscriptDays: clinic.retentionTranscriptDays,
      invitationExpiresAt: invitation.expiresAt,
      consumedAt: invitation.consumedAt,
    })
    .from(invitation)
    .innerJoin(interviewSession, eq(interviewSession.id, invitation.interviewSessionId))
    .innerJoin(appointment, eq(appointment.id, interviewSession.appointmentId))
    .innerJoin(doctor, eq(doctor.id, appointment.doctorId))
    .innerJoin(patient, eq(patient.id, appointment.patientId))
    .innerJoin(clinic, eq(clinic.id, appointment.clinicId))
    .where(eq(invitation.tokenHash, hashToken(token)))
    .limit(1);

  if (!row) return null;

  return {
    sessionId: row.sessionId,
    status: row.status,
    locale: asLocale(row.locale),
    templateId: row.templateId,
    currentQuestionId: row.currentQuestionId,
    askedQuestionIds: row.askedQuestionIds ?? [],
    attempts: row.attempts ?? {},
    redFlagRuleId: row.redFlagRuleId,
    clinicId: row.clinicId,
    doctorName: row.doctorName,
    clinicName: row.clinicName,
    clinicPhone: row.clinicPhone,
    patientName: row.patientName,
    scheduledFor: row.scheduledFor.toISOString(),
    pashtoVoiceEnabled: row.pashtoVoiceEnabled,
    retentionAudioDays: row.retentionAudioDays,
    retentionTranscriptDays: row.retentionTranscriptDays,
    invitationExpiresAt: row.invitationExpiresAt,
    consumedAt: row.consumedAt,
  };
}

async function loadAnswers(tx: Tx, sessionId: string): Promise<SlotAnswer[]> {
  const rows = await tx
    .select()
    .from(slotValue)
    .where(eq(slotValue.interviewSessionId, sessionId));

  return rows.map((row) => ({
    slot: row.slotKey as SlotAnswer["slot"],
    value: row.value ?? null,
    status: row.status === "not_provided" ? "not_provided" : "provided",
    sourceUtteranceId: row.sourceUtteranceId,
    confidence: row.confidence ? Number(row.confidence) : 1,
  }));
}

function buildState(context: SessionContext, answers: SlotAnswer[]): EngineState {
  const base = initialState(context.templateId, context.locale);
  return {
    ...base,
    status:
      context.status === "completed"
        ? "completed"
        : context.status === "escalated"
          ? "escalated"
          : context.status === "abandoned"
            ? "abandoned"
            : "in_progress",
    answers: Object.fromEntries(answers.map((answer) => [answer.slot, answer])),
    askedQuestionIds: context.askedQuestionIds,
    attempts: context.attempts,
  };
}

export function questionPayload(
  question: QuestionDefinition,
  locale: Locale,
): QuestionPayload {
  return {
    id: question.id,
    slot: question.slot,
    kind: getSlot(question.slot)?.kind ?? "text",
    text: question.text[locale],
    helper: question.helper?.[locale],
    choices: question.choices?.map((choice) => ({
      value: choice.value,
      label: choice.label[locale],
    })),
    min: question.slot === "severity" ? 0 : undefined,
    max: question.slot === "severity" ? 10 : undefined,
  };
}

function escalationPayload(
  context: SessionContext,
  severity: "emergency" | "urgent",
): EscalationPayload {
  if (severity === "urgent") {
    const copy = URGENT_COPY[context.locale];
    return { severity, title: copy.title, body: copy.body };
  }
  const copy = EMERGENCY_COPY[context.locale];
  return {
    severity,
    title: copy.title,
    body: copy.body,
    instruction: copy.instruction,
    numbers: copy.numbers,
  };
}

async function buildView(
  tx: Tx,
  context: SessionContext,
  extra: { needsConsent: boolean; escalation: EscalationPayload | null },
): Promise<InterviewViewData> {
  const template = getTemplate(context.templateId);
  const answers = await loadAnswers(tx, context.sessionId);
  const state = buildState(context, answers);

  const question =
    context.currentQuestionId && state.status === "in_progress"
      ? (template?.questions.find((entry) => entry.id === context.currentQuestionId) ??
        null)
      : state.status === "in_progress"
        ? nextQuestion(state)
        : null;

  const [existingReport] = await tx
    .select({ id: reportTable.id })
    .from(reportTable)
    .where(eq(reportTable.interviewSessionId, context.sessionId))
    .limit(1);

  const escalation =
    extra.escalation ??
    (context.status === "escalated" && context.redFlagRuleId
      ? escalationPayload(
          context,
          context.redFlagRuleId === "high_fever" ||
            context.redFlagRuleId === "persistent_vomiting"
            ? "urgent"
            : "emergency",
        )
      : null);

  // Voice answer paths (multilingual voice plan): ElevenLabs streams live
  // with interim transcripts; the local sidecar takes a recorded clip with
  // automatic language detection. Everything else falls back to typing.
  const speechProvider = process.env.SPEECH_PROVIDER;
  const voiceEnabled =
    (speechProvider === "elevenlabs" || speechProvider === "local") &&
    (context.locale !== "ps" || context.pashtoVoiceEnabled);

  return {
    ok: true,
    sessionId: context.sessionId,
    status: context.status,
    locale: context.locale,
    templateId: context.templateId,
    templateName: template?.name[context.locale] ?? context.templateId,
    doctorName: context.doctorName,
    clinicName: context.clinicName,
    clinicPhone: context.clinicPhone,
    patientName: context.patientName,
    scheduledFor: context.scheduledFor,
    needsConsent: extra.needsConsent,
    consentVersion: CONSENT_VERSION,
    question: question ? questionPayload(question, context.locale) : null,
    progress: progress(state),
    canGoBack: state.status === "in_progress" && state.askedQuestionIds.length > 0,
    completed: context.status === "completed",
    reportReady: Boolean(existingReport),
    escalation,
    voiceEnabled,
    voiceInputMode: !voiceEnabled
      ? null
      : speechProvider === "elevenlabs"
        ? ("realtime" as const)
        : ("clip" as const),
    retention: {
      audioDays: context.retentionAudioDays,
      transcriptDays: context.retentionTranscriptDays,
    },
  };
}

export async function getInterviewView(token: string): Promise<InterviewViewResult> {
  return db.transaction(async (tx) => {
    const context = await loadContext(tx, token);
    if (!context) return { ok: false as const, reason: "invalid" as const };

    const [consent] = await tx
      .select({ id: consentRecord.id })
      .from(consentRecord)
      .where(eq(consentRecord.interviewSessionId, context.sessionId))
      .limit(1);

    if (context.status === "completed") {
      const view = await buildView(tx, context, {
        needsConsent: false,
        escalation: null,
      });
      return { ...view, completed: true, question: null };
    }

    if (isExpired(context.invitationExpiresAt) && !consent) {
      return { ok: false as const, reason: "expired" as const };
    }

    return buildView(tx, context, { needsConsent: !consent, escalation: null });
  });
}

export async function grantConsent(
  token: string,
  localeInput: string,
  ipHash: string | null,
  userAgentHash: string | null,
): Promise<InterviewViewResult> {
  const locale = asLocale(localeInput);

  return db.transaction(async (tx) => {
    const context = await loadContext(tx, token);
    if (!context) return { ok: false as const, reason: "invalid" as const };
    if (context.status === "completed") {
      return { ok: false as const, reason: "completed" as const };
    }
    if (isExpired(context.invitationExpiresAt)) {
      return { ok: false as const, reason: "expired" as const };
    }

    const [existing] = await tx
      .select({ id: consentRecord.id })
      .from(consentRecord)
      .where(eq(consentRecord.interviewSessionId, context.sessionId))
      .limit(1);

    if (!existing) {
      await tx.insert(consentRecord).values({
        interviewSessionId: context.sessionId,
        consentVersion: CONSENT_VERSION,
        locale,
        ipHash,
        userAgentHash,
      });

      await tx
        .update(interviewSession)
        .set({
          status: "in_progress",
          locale,
          startedAt: new Date(),
        })
        .where(eq(interviewSession.id, context.sessionId));

      await appendAuditTx(tx, {
        clinicId: context.clinicId,
        actorType: "patient",
        actorId: null,
        action: "consent.granted",
        subjectType: "interview_session",
        subjectId: context.sessionId,
        metadata: { consentVersion: CONSENT_VERSION, locale },
      });
    }

    // A repeat consent call must not change the language of an interview that
    // already started: the consented locale is the one stored on the session.
    const updated: SessionContext = {
      ...context,
      status: "in_progress",
      locale: existing ? context.locale : locale,
    };
    return buildView(tx, updated, { needsConsent: false, escalation: null });
  });
}

async function persistAnswers(
  tx: Tx,
  sessionId: string,
  state: EngineState,
): Promise<void> {
  for (const answer of Object.values(state.answers)) {
    await tx
      .insert(slotValue)
      .values({
        interviewSessionId: sessionId,
        slotKey: answer.slot,
        value: answer.value,
        status: answer.status,
        sourceUtteranceId: answer.status === "provided" ? answer.sourceUtteranceId : null,
        confidence: String(answer.confidence ?? 1),
      })
      .onConflictDoUpdate({
        target: [slotValue.interviewSessionId, slotValue.slotKey],
        set: {
          value: answer.value,
          status: answer.status,
          sourceUtteranceId:
            answer.status === "provided" ? answer.sourceUtteranceId : null,
          confidence: String(answer.confidence ?? 1),
        },
      });
  }
}

async function persistReport(
  tx: Tx,
  context: SessionContext,
  state: EngineState,
): Promise<string | null> {
  const existing = await tx
    .select({ id: reportTable.id })
    .from(reportTable)
    .where(eq(reportTable.interviewSessionId, context.sessionId))
    .limit(1);

  if (existing.length > 0) return existing[0].id;

  const utteranceRows = await tx
    .select({ id: utterance.id, seq: utterance.seq, text: utterance.text })
    .from(utterance)
    .where(eq(utterance.interviewSessionId, context.sessionId))
    .orderBy(asc(utterance.seq));

  const refs: UtteranceRef[] = utteranceRows.map((row) => ({
    id: row.id,
    seq: row.seq,
    text: row.text,
  }));

  const draft = assembleReport({
    state,
    locale: context.locale,
    utterances: refs,
    redFlag: context.redFlagRuleId
      ? {
          ruleId: context.redFlagRuleId,
          severity:
            context.redFlagRuleId === "high_fever" ||
            context.redFlagRuleId === "persistent_vomiting"
              ? "urgent"
              : "emergency",
        }
      : null,
  });

  const [created] = await tx
    .insert(reportTable)
    .values({
      interviewSessionId: context.sessionId,
      status: "ready",
      quality: draft.quality,
      bankVersion: draft.bankVersion,
    })
    .returning({ id: reportTable.id });

  let position = 0;
  for (const section of draft.sections) {
    for (const item of section.items) {
      await tx.insert(reportItemTable).values({
        reportId: created.id,
        slotKey: item.slot as never,
        section: section.section,
        label: item.label,
        value: item.value,
        status: item.status,
        verified: item.verified,
        sourceUtteranceId: item.sourceUtteranceId,
        position,
      });
      position += 1;
    }
  }

  await appendAuditTx(tx, {
    clinicId: context.clinicId,
    actorType: "system",
    actorId: null,
    action: "report.assembled",
    subjectType: "report",
    subjectId: created.id,
    metadata: {
      verified: draft.quality.verified,
      unverified: draft.quality.unverified,
      notProvided: draft.quality.notProvided,
    },
  });

  return created.id;
}

export type SubmitTurnResult =
  | { ok: true; view: InterviewViewData }
  | {
      ok: false;
      reason: "invalid" | "expired" | "completed" | "consent_required" | "empty";
    };

export async function submitTurn(
  token: string,
  textInput: string,
  ipHash: string | null,
  explicitIntent?: "skip" | "stop",
): Promise<SubmitTurnResult> {
  const text = explicitIntent ? explicitIntent : textInput.trim();
  if (text.length === 0) return { ok: false, reason: "empty" };
  if (text.length > 2000) return { ok: false, reason: "empty" };

  const timer = createTimer("turn");
  try {
    return await submitTurnTransaction(timer, token, text, explicitIntent);
  } finally {
    timer.flush();
  }
}

async function submitTurnTransaction(
  timer: Timer,
  token: string,
  text: string,
  explicitIntent?: "skip" | "stop",
): Promise<SubmitTurnResult> {
  return db.transaction(async (tx) => {
    const context = await loadContext(tx, token);
    timer.mark("loadContext");
    if (!context) return { ok: false as const, reason: "invalid" as const };
    // A stopped (abandoned) interview is over just like a completed or
    // escalated one: the invitation is consumed, so a further turn must be
    // refused before any write — never resumed, never re-stamped.
    if (
      context.status === "completed" ||
      context.status === "escalated" ||
      context.status === "abandoned"
    ) {
      return { ok: false as const, reason: "completed" as const };
    }
    if (isExpired(context.invitationExpiresAt)) {
      return { ok: false as const, reason: "expired" as const };
    }

    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${context.sessionId}))`);

    const [consent] = await tx
      .select({ id: consentRecord.id })
      .from(consentRecord)
      .where(eq(consentRecord.interviewSessionId, context.sessionId))
      .limit(1);

    if (!consent) {
      return { ok: false as const, reason: "consent_required" as const };
    }

    const template = getTemplate(context.templateId);
    if (!template) return { ok: false as const, reason: "invalid" as const };

    const answers = await loadAnswers(tx, context.sessionId);
    const state = buildState(context, answers);
    const question =
      (context.currentQuestionId
        ? template.questions.find((entry) => entry.id === context.currentQuestionId)
        : undefined) ?? nextQuestion(state);

    if (!question) {
      // Nothing is eligible to ask (all questions asked, no current one —
      // the state a crash between writes leaves). Finish the interview for
      // real: completed status, invitation consumed, report assembled, audit
      // event. The old bare refusal looped the patient on "Something went
      // wrong" and left the session in_progress forever with no report.
      const now = new Date();
      await tx
        .update(interviewSession)
        .set({ status: "completed", completedAt: now, currentQuestionId: null })
        .where(eq(interviewSession.id, context.sessionId));
      await tx
        .update(invitation)
        .set({ consumedAt: now })
        .where(eq(invitation.interviewSessionId, context.sessionId));

      await persistReport(tx, context, state);

      await appendAuditTx(tx, {
        clinicId: context.clinicId,
        actorType: "patient",
        actorId: null,
        action: "interview.completed",
        subjectType: "interview_session",
        subjectId: context.sessionId,
        metadata: { reason: "no_questions_left" },
      });

      const view = await buildView(
        tx,
        { ...context, status: "completed", currentQuestionId: null },
        { needsConsent: false, escalation: null },
      );
      return { ok: true as const, view: { ...view, question: null, completed: true } };
    }

    const [{ nextSeq }] = await tx
      .select({ nextSeq: max(utterance.seq) })
      .from(utterance)
      .where(eq(utterance.interviewSessionId, context.sessionId));

    const [inserted] = await tx
      .insert(utterance)
      .values({
        interviewSessionId: context.sessionId,
        consentRecordId: consent.id,
        seq: (nextSeq ?? 0) + 1,
        role: "patient",
        text,
        locale: context.locale,
        questionId: question.id,
      })
      .returning({ id: utterance.id });

    const redFlag = evaluateRedFlags(text, context.locale, answers);

    if (redFlag) {
      // Record the turn that raised the alarm before closing the interview, so
      // the doctor sees the patient's own words even though no normal
      // extraction ran. The deterministic extractor is used; no model is needed.
      const fallback = await new FakeLlmProvider().extract({
        utterance: text,
        locale: context.locale,
        templateId: context.templateId,
        question: {
          id: question.id,
          slot: question.slot,
          kind: getSlot(question.slot)?.kind ?? "text",
          text: question.text[context.locale],
        },
        allowedSlots: [
          { key: question.slot, kind: getSlot(question.slot)?.kind ?? "text" },
        ],
        alreadyProvided: [],
      });

      const escalatedState = applyTurn(state, {
        questionId: question.id,
        utteranceId: inserted.id,
        utteranceText: text,
        extraction: fallback,
      });
      await persistAnswers(tx, context.sessionId, escalatedState);

      await tx.insert(redFlagEvent).values({
        interviewSessionId: context.sessionId,
        ruleId: redFlag.id,
        severity: redFlag.severity,
        triggeredByUtteranceId: inserted.id,
        matchedText: text.slice(0, 300),
      });

      await tx
        .update(interviewSession)
        .set({
          status: "escalated",
          redFlagRuleId: redFlag.id,
          completedAt: new Date(),
          currentQuestionId: null,
        })
        .where(eq(interviewSession.id, context.sessionId));

      await tx
        .update(invitation)
        .set({ consumedAt: new Date() })
        .where(eq(invitation.interviewSessionId, context.sessionId));

      const escalatedContext: SessionContext = {
        ...context,
        status: "escalated",
        redFlagRuleId: redFlag.id,
      };
      await persistReport(tx, escalatedContext, escalatedState);

      await appendAuditTx(tx, {
        clinicId: context.clinicId,
        actorType: "patient",
        actorId: null,
        action: "interview.escalated",
        subjectType: "interview_session",
        subjectId: context.sessionId,
        metadata: { ruleId: redFlag.id, severity: redFlag.severity },
      });

      const view = await buildView(tx, escalatedContext, {
        needsConsent: false,
        escalation: escalationPayload(escalatedContext, redFlag.severity),
      });
      return { ok: true as const, view: { ...view, question: null, completed: true } };
    }

    timer.mark("preLlm");
    const provider = createLlmProvider();
    // A tapped choice or scale number is already the answer: no model needed.
    const tapped = explicitIntent ? null : directAnswer(question, text, context.locale);
    let extraction;
    try {
      extraction = explicitIntent
        ? { intent: explicitIntent, updates: [] }
        : tapped
          ? tapped
          : await timer.span("llm", () =>
            provider.extract({
              utterance: text,
              locale: context.locale,
              templateId: context.templateId,
              question: {
                id: question.id,
                slot: question.slot,
                kind:
                  question.choices && question.choices.length > 0
                    ? "choice"
                    : question.slot === "severity"
                      ? "scale"
                      : "text",
                text: question.text[context.locale],
                choices: question.choices?.map((choice) => ({
                  value: choice.value,
                  label: choice.label[context.locale],
                })),
              },
              allowedSlots: template.questions.map((entry) => {
                const definition = getSlot(entry.slot);
                return {
                  key: entry.slot,
                  kind: definition?.kind ?? ("text" as const),
                  options: definition?.options?.map((option) => ({
                    value: option.value,
                    label: option.label[context.locale],
                  })),
                };
              }),
              alreadyProvided: Object.values(state.answers).map((answer) => ({
                slot: answer.slot,
                value: Array.isArray(answer.value)
                  ? answer.value.join(", ")
                  : String(answer.value ?? ""),
              })),
            }),
          );
    } catch {
      // Deterministic fallback keeps the interview moving when the model fails.
      extraction = await new FakeLlmProvider().extract({
        utterance: text,
        locale: context.locale,
        templateId: context.templateId,
        question: {
          id: question.id,
          slot: question.slot,
          kind: "text",
          text: question.text[context.locale],
        },
        allowedSlots: [{ key: question.slot, kind: "text" }],
        alreadyProvided: [],
      });
    }

    const nextState = applyTurn(state, {
      questionId: question.id,
      utteranceId: inserted.id,
      utteranceText: text,
      extraction,
    });

    await persistAnswers(tx, context.sessionId, nextState);
    timer.mark("persistAnswers");

    const upcoming = nextQuestion(nextState);
    const finished =
      nextState.status === "abandoned" ||
      (upcoming === null && nextState.status === "in_progress");

    await tx
      .update(interviewSession)
      .set({
        status:
          nextState.status === "abandoned"
            ? "abandoned"
            : finished
              ? "completed"
              : "in_progress",
        currentQuestionId: upcoming?.id ?? null,
        askedQuestionIds: nextState.askedQuestionIds,
        attempts: nextState.attempts,
        completedAt: finished || nextState.status === "abandoned" ? new Date() : null,
      })
      .where(eq(interviewSession.id, context.sessionId));

    if (finished || nextState.status === "abandoned") {
      await tx
        .update(invitation)
        .set({ consumedAt: new Date() })
        .where(eq(invitation.interviewSessionId, context.sessionId));
      await persistReport(tx, context, nextState);
    }

    await appendAuditTx(tx, {
      clinicId: context.clinicId,
      actorType: "patient",
      actorId: null,
      action: "interview.turn",
      subjectType: "interview_session",
      subjectId: context.sessionId,
      metadata: {
        questionId: question.id,
        intent: extraction.intent,
        accepted: extraction.updates.length,
      },
    });
    timer.mark("audit");

    const updatedContext: SessionContext = {
      ...context,
      // Mirror the row written above: a stopped interview is `abandoned`,
      // never `completed` — `finished` is true for abandoned too, so
      // checking it first told the patient "report is ready" while the
      // session said stopped (the view/DB divergence the stop e2e caught).
      status:
        nextState.status === "abandoned"
          ? "abandoned"
          : finished
            ? "completed"
            : "in_progress",
      currentQuestionId: upcoming?.id ?? null,
      askedQuestionIds: nextState.askedQuestionIds,
      attempts: nextState.attempts,
    };

    const view = await buildView(tx, updatedContext, {
      needsConsent: false,
      escalation: null,
    });
    timer.mark("buildView");

    return {
      ok: true as const,
      view: {
        ...view,
        question: upcoming ? questionPayload(upcoming, context.locale) : null,
        completed: finished,
      },
    };
  });
}

/** Creates the invitation row for an interview; returns the raw token once. */
export async function createInvitation(
  tx: Tx,
  sessionId: string,
  token: string,
  expiresAt: Date,
): Promise<void> {
  await tx.insert(invitation).values({
    interviewSessionId: sessionId,
    tokenHash: hashToken(token),
    expiresAt,
  });
}

export async function findOpenInvitation(sessionId: string) {
  const [row] = await db
    .select({
      id: invitation.id,
      expiresAt: invitation.expiresAt,
      consumedAt: invitation.consumedAt,
    })
    .from(invitation)
    .where(
      and(eq(invitation.interviewSessionId, sessionId), isNull(invitation.consumedAt)),
    )
    .orderBy(desc(invitation.createdAt))
    .limit(1);
  return row ?? null;
}

/**
 * Re-opens the question the patient answered last so they can answer it again
 * (this is also how a Skip is undone). `fromQuestionId` is the question on the
 * patient's screen: a second tap on the same screen arrives with an id that is
 * no longer current and is ignored, so a double tap never goes back twice.
 * The earlier words stay in the transcript; only the stored answer is dropped.
 */
export async function goBack(
  token: string,
  fromQuestionId: string,
): Promise<SubmitTurnResult> {
  return db.transaction(async (tx) => {
    const context = await loadContext(tx, token);
    if (!context) return { ok: false as const, reason: "invalid" as const };
    if (
      context.status === "completed" ||
      context.status === "escalated" ||
      context.status === "abandoned"
    ) {
      return { ok: false as const, reason: "completed" as const };
    }
    if (isExpired(context.invitationExpiresAt)) {
      return { ok: false as const, reason: "expired" as const };
    }

    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${context.sessionId}))`);

    const [consent] = await tx
      .select({ id: consentRecord.id })
      .from(consentRecord)
      .where(eq(consentRecord.interviewSessionId, context.sessionId))
      .limit(1);
    if (!consent) {
      return { ok: false as const, reason: "consent_required" as const };
    }

    const answers = await loadAnswers(tx, context.sessionId);
    const state = buildState(context, answers);
    const shown = context.currentQuestionId ?? nextQuestion(state)?.id ?? null;
    const back = shown === fromQuestionId ? stepBack(state) : null;

    if (!back || back.questionId === null) {
      const view = await buildView(tx, context, { needsConsent: false, escalation: null });
      return { ok: true as const, view };
    }

    await tx
      .delete(slotValue)
      .where(
        and(
          eq(slotValue.interviewSessionId, context.sessionId),
          inArray(slotValue.slotKey, back.removedSlots),
        ),
      );
    await tx
      .update(interviewSession)
      .set({
        currentQuestionId: back.questionId,
        askedQuestionIds: back.state.askedQuestionIds,
        attempts: back.state.attempts,
      })
      .where(eq(interviewSession.id, context.sessionId));

    await appendAuditTx(tx, {
      clinicId: context.clinicId,
      actorType: "patient",
      actorId: null,
      action: "interview.back",
      subjectType: "interview_session",
      subjectId: context.sessionId,
      metadata: { reopenedQuestionId: back.questionId, removedSlots: back.removedSlots },
    });

    const view = await buildView(
      tx,
      {
        ...context,
        currentQuestionId: back.questionId,
        askedQuestionIds: back.state.askedQuestionIds,
        attempts: back.state.attempts,
      },
      { needsConsent: false, escalation: null },
    );
    return { ok: true as const, view };
  });
}
