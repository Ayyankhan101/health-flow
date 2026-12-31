import { and, desc, eq, inArray, isNotNull, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  reportVersion,
  slotValue,
  symptomSubmission,
  userAccount,
  utterance,
  type ReportKind,
} from "@/db/schema";
import { decryptString, encryptString } from "@/lib/crypto";
import type { English } from "@/lib/english";
import {
  RED_FLAG_RULES,
  evaluateRedFlagsAnyLanguage,
  type Locale,
  type SlotKey,
} from "@/packages/clinical-protocol";
import { createEnglishTranslator, type EnglishTranslator } from "@/packages/llm";
import { awaitsPayment } from "@/packages/payments";
import { holdActivePatient } from "./accounts";
import { appendAudit, appendAuditTx, type Tx } from "./audit";
import { activeConsent, holdConsent } from "./consent";
import { isUuid } from "./doctors";
import { englishOf, isInEnglish, keepEnglish, translateMissing } from "./english";
import { AppError } from "./errors";
import { notify } from "./notifications";
import { consumeRateLimit } from "./rate-limit";
import { paymentOptions } from "./visit-payment";

export const MAX_FIELD = 2000;
export const MAX_REASON = 500;

export interface RedFlag {
  ruleId: string;
  severity: "emergency" | "urgent";
}

export interface ReportEntry {
  slot: SlotKey;
  value: string | null;
  /** The patient's own words behind the value; null once someone rewrote it. */
  quote: string | null;
  status: "provided" | "not_provided";
  verified: boolean;
  by: ReportKind;
  /** False when the patient was never asked, so that empty does not mean "none". */
  asked?: false;
  /** A doctor's latest correction to this line. Never sent to the patient. */
  correction?: { from: string | null; reason: string };
}

export interface ReportContent {
  templateId: string;
  locale: Locale;
  items: ReportEntry[];
  originalWords: string[];
  redFlag: RedFlag | null;
  bankVersion: string;
  /**
   * The questions in the doctor's own words, by line: that text is the label. Kept with
   * the report, because the doctor can replace the question afterwards.
   */
  questionTexts?: Partial<Record<SlotKey, Record<Locale, string>>>;
}

export interface ReportView {
  submissionId: string;
  status: string;
  version: number;
  kind: ReportKind;
  createdAt: Date;
  content: ReportContent;
}

export function redFlagFor(ruleId: string | null): RedFlag | null {
  const rule = RED_FLAG_RULES.find((entry) => entry.id === ruleId);
  return rule ? { ruleId: rule.id, severity: rule.severity } : null;
}

export async function ownSubmission(patientId: string, submissionId: string) {
  const [row] = isUuid(submissionId)
    ? await db
        .select()
        .from(symptomSubmission)
        .where(
          and(
            eq(symptomSubmission.id, submissionId),
            eq(symptomSubmission.patientId, patientId),
          ),
        )
    : [];
  if (!row) throw new AppError("not_found", 404);
  return row;
}

export async function latestVersion(executor: Tx | typeof db, submissionId: string) {
  const [row] = await executor
    .select()
    .from(reportVersion)
    .where(eq(reportVersion.submissionId, submissionId))
    .orderBy(desc(reportVersion.version))
    .limit(1);
  if (!row) return null;
  return { row, content: JSON.parse(decryptString(row.contentCipher)) as ReportContent };
}

/**
 * Makes saves of one report take turns: without it a patient's save and a doctor's
 * review can each build on the version the other is replacing. Take it first.
 */
export async function lockReport(
  tx: Tx,
  submissionId: string,
  /** "update" also keeps an appointment from taking the report: use it to delete. */
  strength: "no key update" | "update" = "no key update",
) {
  const [row] = await tx
    .select({
      status: symptomSubmission.status,
      submittedAt: symptomSubmission.submittedAt,
    })
    .from(symptomSubmission)
    .where(eq(symptomSubmission.id, submissionId))
    .for(strength);
  if (!row) throw new AppError("not_found", 404);
  return row;
}

/**
 * Deletes intakes with every word, answer and summary in them. The order matters:
 * the database refuses to drop words that an answer still rests on.
 */
export async function deleteSubmissions(tx: Tx, which: SQL): Promise<void> {
  const ids = tx
    .select({ id: symptomSubmission.id })
    .from(symptomSubmission)
    .where(which);
  await tx.delete(slotValue).where(inArray(slotValue.submissionId, ids));
  await tx.delete(utterance).where(inArray(utterance.submissionId, ids));
  // Takes every version of the reports with it.
  await tx.delete(symptomSubmission).where(which);
}

/** Versions are only ever added: nothing a report said before is overwritten. */
export async function writeVersion(
  tx: Tx,
  submissionId: string,
  kind: ReportKind,
  authorId: string | null,
  content: ReportContent,
) {
  const previous = await latestVersion(tx, submissionId);
  const [row] = await tx
    .insert(reportVersion)
    .values({
      submissionId,
      version: (previous?.row.version ?? 0) + 1,
      kind,
      authorId,
      contentCipher: encryptString(JSON.stringify(content)),
    })
    .returning();
  return row!;
}

/** The report as the patient may have it: without the doctor's reasons. */
export function withoutCorrections(content: ReportContent): ReportContent {
  return {
    ...content,
    items: content.items.map(({ correction: _correction, ...item }) => item),
  };
}

/** The warning a report carries once these texts are read as well. */
export function withWarning(content: ReportContent, texts: string[]): ReportContent {
  const found = evaluateRedFlagsAnyLanguage(texts.join("\n"), content.locale);
  return found && content.redFlag?.severity !== "emergency"
    ? { ...content, redFlag: { ruleId: found.id, severity: found.severity } }
    : content;
}

/**
 * Applies a person's corrections; an unchanged field keeps its origin. A doctor
 * gives a reason for every line they change.
 */
export function applyEdits(
  content: ReportContent,
  edits: Record<string, unknown>,
  by: ReportKind,
  reasons: Record<string, unknown> = {},
): ReportContent {
  const known = new Set<string>(content.items.map((item) => item.slot));
  for (const [slot, value] of Object.entries(edits)) {
    if (!known.has(slot) || typeof value !== "string")
      throw new AppError("invalid_field");
    if (value.trim().length > MAX_FIELD) throw new AppError("answer_too_long");
  }

  const items = content.items.map((item): ReportEntry => {
    const raw = edits[item.slot];
    if (typeof raw !== "string") return item;
    const value = raw.trim();
    if (value === (item.value ?? "")) return item;
    let correction: ReportEntry["correction"];
    if (by === "doctor") {
      const given = reasons[item.slot];
      const reason = typeof given === "string" ? given.trim() : "";
      if (!reason) throw new AppError("reason_required");
      if (reason.length > MAX_REASON) throw new AppError("answer_too_long");
      correction = { from: item.value, reason };
    }
    return {
      ...(correction && { correction }),
      ...(item.asked === false && { asked: false }),
      slot: item.slot,
      value: value || null,
      quote: null,
      status: value ? "provided" : "not_provided",
      verified: Boolean(value),
      by,
    };
  });

  // Every line, not only the changed ones: an English line can match a rule that the
  // patient's own words, checked when they said them, did not.
  return withWarning(
    { ...content, items },
    items.flatMap((item) => item.value ?? []),
  );
}

export async function patientReport(
  patientId: string,
  submissionId: string,
): Promise<ReportView> {
  const submission = await ownSubmission(patientId, submissionId);
  const latest = await latestVersion(db, submission.id);
  if (!latest) throw new AppError("not_ready", 409);
  await appendAudit({
    actorType: "patient",
    actorId: patientId,
    action: "report.viewed",
    subjectType: "symptom_submission",
    subjectId: submission.id,
  });
  return {
    submissionId: submission.id,
    status: submission.status,
    version: latest.row.version,
    kind: latest.row.kind,
    createdAt: latest.row.createdAt,
    content: withoutCorrections(latest.content),
  };
}

/** Where the patient's report is, which decides what they can still do with it. */
export interface ReportHolder {
  /** The open or finished visit that holds it now. */
  appointmentId: string | null;
  /** That visit's doctor. */
  doctorName: string | null;
  /** Some visit has held it, even one cancelled since, so it cannot be removed. */
  sent: boolean;
  /** That doctor cannot open it before the visit is paid. */
  awaitsPayment: boolean;
  /** The patient can still pay for it: its time is not over. */
  canPay: boolean;
  /** A doctor has checked it, so it cannot be changed. */
  reviewed: boolean;
}

export async function reportHolder(
  patientId: string,
  submissionId: string,
  now: Date = new Date(),
): Promise<ReportHolder> {
  const rows = await db
    .select({
      appointmentId: appointment.id,
      doctorName: userAccount.fullName,
      status: appointment.status,
      reviewedAt: appointment.reviewedAt,
      startsAt: appointment.startsAt,
      durationMinutes: appointment.durationMinutes,
      createdAt: appointment.createdAt,
      paymentDue: appointment.paymentDue,
      paidAt: appointment.paidAt,
    })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.doctorId))
    .where(
      and(
        eq(appointment.submissionId, submissionId),
        eq(appointment.patientId, patientId),
      ),
    );
  const live = rows.find(
    (row) => row.status === "confirmed" || row.status === "completed",
  );
  return {
    appointmentId: live?.appointmentId ?? null,
    doctorName: live?.doctorName ?? null,
    sent: rows.length > 0,
    awaitsPayment: Boolean(live && awaitsPayment(live)),
    canPay: Boolean(live && paymentOptions(live, now).canPay),
    reviewed: rows.some((row) => row.reviewedAt !== null),
  };
}

/** The doctor may have read it already. One they cannot open yet needs no notice. */
async function tellDoctorOfChange(tx: Tx, submissionId: string): Promise<void> {
  const [visit] = await tx
    .select()
    .from(appointment)
    .where(
      and(
        eq(appointment.submissionId, submissionId),
        eq(appointment.status, "confirmed"),
      ),
    );
  if (!visit || awaitsPayment(visit)) return;
  await notify(tx, {
    userId: visit.doctorId,
    kind: "report_changed",
    appointmentId: visit.id,
  });
}

/**
 * The English of what the doctor could not read in this report, as far as it can be
 * had now. Sending never waits for more than this one call, and never fails with it.
 */
async function englishForSending(
  patientId: string,
  submissionId: string,
  edits: Record<string, unknown>,
  translator: EnglishTranslator | null,
): Promise<English> {
  const latest = await latestVersion(db, submissionId);
  if (!latest || !translator) return {};
  const content = applyEdits(latest.content, edits, "patient");
  const known = await englishOf(submissionId);
  if (isInEnglish(content, known)) return {};
  // The same allowance as the questions: each is a call to the same service.
  if (!(await consumeRateLimit(`intake:${patientId}`, 40, 600)).allowed) return {};
  try {
    return await translateMissing(content, known, translator);
  } catch (error) {
    console.error(
      "translation failed",
      error instanceof Error ? error.message.slice(0, 80) : "unknown",
    );
    return {};
  }
}

/**
 * The patient's corrections and submission, stored as a new version. Gives back the
 * warning it carries now, because the last check can raise one.
 */
export async function saveReport(
  patientId: string,
  submissionId: string,
  edits: Record<string, unknown>,
  translator: EnglishTranslator | null = createEnglishTranslator(),
): Promise<{ version: number; content: ReportContent }> {
  if (!(await activeConsent(patientId))) throw new AppError("consent_required", 403);
  const submission = await ownSubmission(patientId, submissionId);
  // Checked again under the lock. Here it keeps words that will be refused from the AI.
  if ((await reportHolder(patientId, submission.id)).reviewed) {
    throw new AppError("already_reviewed", 409);
  }
  const made =
    submission.status === "ready" || submission.status === "submitted"
      ? await englishForSending(patientId, submission.id, edits, translator)
      : {};

  return db.transaction(async (tx) => {
    await holdActivePatient(tx, patientId);
    // Read under the lock: the draft can be discarded while this save waits.
    const current = await lockReport(tx, submission.id);
    if (current.status !== "ready" && current.status !== "submitted") {
      throw new AppError("not_ready", 409);
    }
    // The consent may have been withdrawn while the words were translated.
    await holdConsent(tx, patientId);
    const [reviewed] = await tx
      .select({ id: appointment.id })
      .from(appointment)
      .where(
        and(
          eq(appointment.submissionId, submission.id),
          isNotNull(appointment.reviewedAt),
        ),
      )
      .limit(1);
    if (reviewed) throw new AppError("already_reviewed", 409);

    const latest = await latestVersion(tx, submission.id);
    if (!latest) throw new AppError("not_ready", 409);
    const edited = applyEdits(latest.content, edits, "patient");
    const english = await keepEnglish(tx, submission.id, edited, made);
    const content = withWarning(edited, Object.values(english));
    const version = await writeVersion(tx, submission.id, "patient", patientId, content);
    await tx
      .update(symptomSubmission)
      .set({
        status: "submitted",
        redFlagRuleId: content.redFlag?.ruleId ?? null,
        submittedAt: current.submittedAt ?? new Date(),
        updatedAt: new Date(),
      })
      .where(eq(symptomSubmission.id, submission.id));
    if (content.items.some((item, index) => item !== latest.content.items[index])) {
      await tellDoctorOfChange(tx, submission.id);
    }
    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: patientId,
      action: "report.submitted",
      subjectType: "symptom_submission",
      subjectId: submission.id,
      metadata: { version: version.version },
    });
    return { version: version.version, content: withoutCorrections(content) };
  });
}
