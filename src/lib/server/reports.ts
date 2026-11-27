import { and, asc, desc, eq, isNull, or, sql, type SQL } from "drizzle-orm";
import { canonicalOrigin } from "@/lib/origin";
import { db } from "@/db/client";
import {
  appointment,
  clinic,
  doctor,
  interviewSession,
  invitation,
  patient,
  payment as paymentTable,
  redFlagEvent,
  report as reportTable,
  reportItem as reportItemTable,
  reportRevision,
  utterance,
} from "@/db/schema";
import {
  RED_FLAG_RULES,
  REPORT_DISCLAIMER,
  isLocale,
  type Locale,
} from "@/packages/clinical-protocol";
import { createInvitation } from "./interviews";
import { createToken, invitationExpiry } from "@/packages/tenancy";
import { decryptString, encryptString } from "@/lib/crypto";
import { interpolate, patientCopy } from "@/i18n/patient";
import { whatsappShareUrl } from "@/lib/whatsapp";
import { appendAudit, appendAuditTx } from "./audit";
import type { CurrentDoctor } from "./auth";
import type { CurrentPatient } from "./patient-auth";

export interface DashboardRow {
  appointmentId: string;
  sessionId: string | null;
  reportId: string | null;
  patientName: string;
  scheduledFor: string;
  status: string;
  templateId: string | null;
  redFlagRuleId: string | null;
  /** "ready" (waiting for the doctor) or "reviewed"; null without a report. */
  reportStatus: string | null;
  quality: {
    verified: number;
    unverified: number;
    notProvided: number;
    total: number;
  } | null;
}

/**
 * The newest appointments, plus every report still waiting for the doctor
 * (escalated ones included), each capped at `limit`. The two are fetched
 * separately so a backlog of unreviewed reports can never hide a new booking,
 * nor a pile of new bookings hide an old unreviewed report. The page re-sorts
 * by day.
 */
export async function listAppointments(
  doctorContext: CurrentDoctor,
  limit = 100,
): Promise<DashboardRow[]> {
  const fetchRows = (extra: SQL | undefined) =>
    db
      .select({
        appointmentId: appointment.id,
        sessionId: interviewSession.id,
        reportId: reportTable.id,
        patientName: patient.firstName,
        scheduledFor: appointment.scheduledFor,
        status: interviewSession.status,
        templateId: interviewSession.templateId,
        redFlagRuleId: interviewSession.redFlagRuleId,
        reportStatus: reportTable.status,
        quality: reportTable.quality,
      })
      .from(appointment)
      .innerJoin(patient, eq(patient.id, appointment.patientId))
      .leftJoin(interviewSession, eq(interviewSession.appointmentId, appointment.id))
      .leftJoin(reportTable, eq(reportTable.interviewSessionId, interviewSession.id))
      .where(
        and(
          eq(appointment.clinicId, doctorContext.clinicId),
          doctorContext.role === "admin"
            ? undefined
            : or(eq(appointment.doctorId, doctorContext.id)),
          extra,
        ),
      )
      // Same slot booked many times: the one just created comes first.
      .orderBy(desc(appointment.scheduledFor), desc(appointment.createdAt))
      .limit(limit);

  const [newest, waiting] = await Promise.all([
    fetchRows(undefined),
    fetchRows(eq(reportTable.status, "ready")),
  ]);
  const seen = new Set<string>();
  const rows = [...newest, ...waiting].filter((row) => {
    if (seen.has(row.appointmentId)) return false;
    seen.add(row.appointmentId);
    return true;
  });

  return rows.map((row) => ({
    appointmentId: row.appointmentId,
    sessionId: row.sessionId,
    reportId: row.reportId,
    patientName: row.patientName,
    scheduledFor: row.scheduledFor.toISOString(),
    status: row.status ?? "no_interview",
    templateId: row.templateId,
    redFlagRuleId: row.redFlagRuleId,
    reportStatus: row.reportStatus ?? null,
    quality: row.quality ?? null,
  }));
}

export interface AppointmentDetail {
  appointmentId: string;
  patientName: string;
  scheduledFor: string;
  doctorName: string;
  /** Null until the patient starts their interview (booked, nothing begun yet). */
  sessionId: string | null;
  /** The interview status, or "no_interview". */
  status: string;
  templateId: string | null;
  locale: string | null;
  reportId: string | null;
  inviteUrl: string | null;
  meetingUrl: string | null;
  /** True once the doctor has given the go-ahead for the patient to join. */
  meetingOpen: boolean;
  /** The patient's payment: "succeeded" unlocks the meeting for them. */
  paymentStatus: string | null;
}

export async function getAppointmentDetail(
  doctorContext: CurrentDoctor,
  appointmentId: string,
): Promise<AppointmentDetail | null> {
  const [row] = await db
    .select({
      appointmentId: appointment.id,
      patientName: patient.firstName,
      scheduledFor: appointment.scheduledFor,
      doctorName: doctor.displayName,
      sessionId: interviewSession.id,
      status: interviewSession.status,
      templateId: interviewSession.templateId,
      locale: interviewSession.locale,
      reportId: reportTable.id,
      meetingUrl: appointment.meetingUrl,
      meetingOpenedAt: appointment.meetingOpenedAt,
      paymentStatus: paymentTable.status,
      clinicId: appointment.clinicId,
    })
    .from(appointment)
    .innerJoin(patient, eq(patient.id, appointment.patientId))
    .innerJoin(doctor, eq(doctor.id, appointment.doctorId))
    // Left joins: a booked appointment has no interview until the patient starts one,
    // and the doctor still needs this page then (the meeting link lives here).
    .leftJoin(interviewSession, eq(interviewSession.appointmentId, appointment.id))
    .leftJoin(reportTable, eq(reportTable.interviewSessionId, interviewSession.id))
    .leftJoin(paymentTable, eq(paymentTable.appointmentId, appointment.id))
    .where(eq(appointment.id, appointmentId))
    .limit(1);

  if (!row || row.clinicId !== doctorContext.clinicId) return null;

  return {
    appointmentId: row.appointmentId,
    patientName: row.patientName,
    scheduledFor: row.scheduledFor.toISOString(),
    doctorName: row.doctorName,
    sessionId: row.sessionId,
    status: row.status ?? "no_interview",
    templateId: row.templateId,
    locale: row.locale,
    reportId: row.reportId,
    inviteUrl: null,
    meetingUrl: row.meetingUrl,
    meetingOpen: row.meetingOpenedAt !== null,
    paymentStatus: row.paymentStatus ?? null,
  };
}

export interface ReportItemView {
  id: string;
  slotKey: string;
  section: string;
  label: string;
  value: string;
  status: string;
  verified: boolean;
  sourceUtteranceId: string | null;
  revisions: { newValue: string; reason: string; at: string }[];
}

export interface ReportView {
  id: string;
  sessionId: string;
  patientName: string;
  doctorName: string;
  scheduledFor: string;
  locale: string;
  status: string;
  quality: { verified: number; unverified: number; notProvided: number; total: number };
  redFlag: { ruleId: string; severity: string } | null;
  disclaimer: string;
  items: ReportItemView[];
  transcript: { id: string; seq: number; text: string; questionId: string | null }[];
}

/** The row both readers resolve before the shared assembly runs. */
interface ReportBaseRow {
  id: string;
  sessionId: string;
  status: string;
  quality: ReportView["quality"];
  locale: string;
  patientName: string;
  doctorName: string;
  scheduledFor: Date;
  redFlagRuleId: string | null;
}

export async function getReportView(
  doctorContext: CurrentDoctor,
  reportId: string,
): Promise<ReportView | null> {
  const [row] = await db
    .select({
      id: reportTable.id,
      sessionId: reportTable.interviewSessionId,
      status: reportTable.status,
      quality: reportTable.quality,
      locale: interviewSession.locale,
      patientName: patient.firstName,
      doctorName: doctor.displayName,
      scheduledFor: appointment.scheduledFor,
      clinicId: appointment.clinicId,
      redFlagRuleId: interviewSession.redFlagRuleId,
    })
    .from(reportTable)
    .innerJoin(interviewSession, eq(interviewSession.id, reportTable.interviewSessionId))
    .innerJoin(appointment, eq(appointment.id, interviewSession.appointmentId))
    .innerJoin(patient, eq(patient.id, appointment.patientId))
    .innerJoin(doctor, eq(doctor.id, appointment.doctorId))
    .where(eq(reportTable.id, reportId))
    .limit(1);

  if (!row || row.clinicId !== doctorContext.clinicId) return null;

  return assembleReportView(row, reportId);
}

/**
 * The same report for the patient who lived it (Phase 7): ownership walks
 * report → session → appointment → patient → account, so another account's
 * report id simply does not resolve. Reads are not audited — matching the
 * doctor's view, only assembly and changes ever write an audit row.
 */
export async function getPatientReportView(
  account: CurrentPatient,
  reportId: string,
): Promise<ReportView | null> {
  const [row] = await db
    .select({
      id: reportTable.id,
      sessionId: reportTable.interviewSessionId,
      status: reportTable.status,
      quality: reportTable.quality,
      locale: interviewSession.locale,
      patientName: patient.firstName,
      doctorName: doctor.displayName,
      scheduledFor: appointment.scheduledFor,
      redFlagRuleId: interviewSession.redFlagRuleId,
    })
    .from(reportTable)
    .innerJoin(interviewSession, eq(interviewSession.id, reportTable.interviewSessionId))
    .innerJoin(appointment, eq(appointment.id, interviewSession.appointmentId))
    .innerJoin(patient, eq(patient.id, appointment.patientId))
    .innerJoin(doctor, eq(doctor.id, appointment.doctorId))
    .where(and(eq(reportTable.id, reportId), eq(patient.accountId, account.id)))
    .limit(1);

  if (!row) return null;

  return assembleReportView(row, reportId);
}

/** Items, revisions, red flag and transcript — the part both readers share. */
async function assembleReportView(
  row: ReportBaseRow,
  reportId: string,
): Promise<ReportView> {
  const items = await db
    .select()
    .from(reportItemTable)
    .where(eq(reportItemTable.reportId, reportId))
    .orderBy(asc(reportItemTable.position));

  const revisions =
    items.length === 0
      ? []
      : await db
          .select()
          .from(reportRevision)
          .where(
            sql`${reportRevision.reportItemId} in (${sql.join(
              items.map((item) => sql`${item.id}`),
              sql`, `,
            )})`,
          )
          .orderBy(desc(reportRevision.createdAt));

  const revisionByItem = new Map<string, ReportItemView["revisions"]>();
  for (const revision of revisions) {
    const list = revisionByItem.get(revision.reportItemId) ?? [];
    list.push({
      newValue: revision.newValue,
      reason: revision.reason,
      at: revision.createdAt.toISOString(),
    });
    revisionByItem.set(revision.reportItemId, list);
  }

  const [flag] = await db
    .select({ ruleId: redFlagEvent.ruleId, severity: redFlagEvent.severity })
    .from(redFlagEvent)
    .where(eq(redFlagEvent.interviewSessionId, row.sessionId))
    .orderBy(desc(redFlagEvent.createdAt))
    .limit(1);

  const transcript = await db
    .select({
      id: utterance.id,
      seq: utterance.seq,
      text: utterance.text,
      questionId: utterance.questionId,
    })
    .from(utterance)
    .where(eq(utterance.interviewSessionId, row.sessionId))
    .orderBy(asc(utterance.seq));

  return {
    id: row.id,
    sessionId: row.sessionId,
    patientName: row.patientName,
    doctorName: row.doctorName,
    scheduledFor: row.scheduledFor.toISOString(),
    locale: row.locale,
    status: row.status,
    quality: row.quality,
    redFlag:
      flag ??
      (row.redFlagRuleId
        ? { ruleId: row.redFlagRuleId, severity: severityForRule(row.redFlagRuleId) }
        : null),
    disclaimer: REPORT_DISCLAIMER[isLocale(row.locale) ? row.locale : "en"],
    items: items.map((item) => ({
      id: item.id,
      slotKey: item.slotKey,
      section: item.section,
      label: item.label,
      value: item.value,
      status: item.status,
      verified: item.verified,
      sourceUtteranceId: item.sourceUtteranceId,
      revisions: revisionByItem.get(item.id) ?? [],
    })),
    transcript,
  };
}

/** Severity straight from the protocol bank, so a degraded read never inflates urgency. */
function severityForRule(ruleId: string): "emergency" | "urgent" {
  return RED_FLAG_RULES.find((rule) => rule.id === ruleId)?.severity ?? "emergency";
}

/** Aggregate the per-item states into the quality snapshot the dashboard and pilot metrics read. */
async function recomputeReportQuality(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  reportId: string,
): Promise<void> {
  const [agg] = await tx
    .select({
      verified: sql<number>`count(*) filter (where ${reportItemTable.verified} and ${reportItemTable.status} = 'provided')::int`,
      unverified: sql<number>`count(*) filter (where ${reportItemTable.status} = 'provided' and not ${reportItemTable.verified})::int`,
      notProvided: sql<number>`count(*) filter (where ${reportItemTable.status} = 'not_provided')::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(reportItemTable)
    // The assembler counts items in sections A–F; section G holds a duplicate
    // listing of the missing items and is display-only.
    .where(
      and(eq(reportItemTable.reportId, reportId), sql`${reportItemTable.section} <> 'G'`),
    );

  await tx
    .update(reportTable)
    .set({
      quality: {
        verified: agg?.verified ?? 0,
        unverified: agg?.unverified ?? 0,
        notProvided: agg?.notProvided ?? 0,
        total: agg?.total ?? 0,
      },
    })
    .where(eq(reportTable.id, reportId));
}

/**
 * ADR 0002: when retention deletes a transcript, the report items it
 * supported must become unverified rather than survive as fact — CONTEXT.md
 * allows an item without a supporting utterance only in the unverified
 * bucket. An item a doctor corrected carries its own authority (its revision)
 * and stays verified. Called by runRetention after transcript deletion;
 * returns how many items were degraded and refreshes each report's stored
 * quality snapshot.
 */
export async function degradeItemsWithoutSource(): Promise<number> {
  return db.transaction(async (tx) => {
    const result = await tx.execute(sql`
      with flipped as (
        update report_item
        set verified = false
        where source_utterance_id is null
          and status = 'provided'
          and verified
          and not exists (
            select 1 from report_revision rv where rv.report_item_id = report_item.id
          )
        returning report_id
      )
      select report_id, count(*)::int as n
      from flipped
      group by report_id
    `);

    const rows =
      (result as { rows?: { report_id?: string | null; n?: number }[] }).rows ?? [];
    for (const row of rows) {
      if (!row.report_id) continue;
      await recomputeReportQuality(tx, row.report_id);
    }
    return rows.reduce((total, row) => total + (row.n ?? 0), 0);
  });
}

export async function correctReportItem(
  doctorContext: CurrentDoctor,
  itemId: string,
  newValue: string,
  reason: string,
): Promise<{ ok: boolean; error?: string }> {
  const trimmedValue = newValue.trim();
  const trimmedReason = reason.trim();
  if (!trimmedValue || trimmedReason.length < 4) {
    return { ok: false, error: "A correction needs a value and a reason." };
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        itemId: reportItemTable.id,
        previousValue: reportItemTable.value,
        reportId: reportItemTable.reportId,
        clinicId: appointment.clinicId,
      })
      .from(reportItemTable)
      .innerJoin(reportTable, eq(reportTable.id, reportItemTable.reportId))
      .innerJoin(
        interviewSession,
        eq(interviewSession.id, reportTable.interviewSessionId),
      )
      .innerJoin(appointment, eq(appointment.id, interviewSession.appointmentId))
      .where(eq(reportItemTable.id, itemId))
      .limit(1);

    if (!row || row.clinicId !== doctorContext.clinicId) {
      return { ok: false, error: "Report item not found." };
    }

    await tx
      .update(reportItemTable)
      .set({ value: trimmedValue, verified: true, status: "provided" })
      .where(eq(reportItemTable.id, itemId));

    await recomputeReportQuality(tx, row.reportId);

    await tx.insert(reportRevision).values({
      reportItemId: itemId,
      doctorId: doctorContext.id,
      previousValue: row.previousValue,
      newValue: trimmedValue,
      reason: trimmedReason,
    });

    await appendAuditTx(tx, {
      clinicId: row.clinicId,
      actorType: "doctor",
      actorId: doctorContext.id,
      action: "report.item_corrected",
      subjectType: "report_item",
      subjectId: itemId,
      metadata: { reportId: row.reportId, reason: trimmedReason },
    });

    return { ok: true };
  });
}

export async function reviewReport(
  doctorContext: CurrentDoctor,
  reportId: string,
): Promise<{ ok: boolean }> {
  const [row] = await db
    .select({ clinicId: appointment.clinicId })
    .from(reportTable)
    .innerJoin(interviewSession, eq(interviewSession.id, reportTable.interviewSessionId))
    .innerJoin(appointment, eq(appointment.id, interviewSession.appointmentId))
    .where(eq(reportTable.id, reportId))
    .limit(1);

  if (!row || row.clinicId !== doctorContext.clinicId) return { ok: false };

  await db
    .update(reportTable)
    .set({
      status: "reviewed",
      reviewedAt: new Date(),
      reviewedByDoctorId: doctorContext.id,
    })
    .where(eq(reportTable.id, reportId));

  await appendAudit({
    clinicId: row.clinicId,
    actorType: "doctor",
    actorId: doctorContext.id,
    action: "report.reviewed",
    subjectType: "report",
    subjectId: reportId,
  });

  return { ok: true };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Builds the one-tap WhatsApp link for an invitation, in the interview's
 * language. The decrypted number only ever goes into this URL for the clinic
 * user who just created the link; it is never stored again or logged.
 */
async function prepareWhatsappUrl(
  tx: Tx,
  clinicId: string,
  phone: string | null,
  locale: Locale,
  inviteUrl: string,
): Promise<string | null> {
  if (!phone) return null;
  const [row] = await tx.select({ name: clinic.name }).from(clinic).where(eq(clinic.id, clinicId)).limit(1);
  const message = interpolate(patientCopy(locale).inviteMessage, {
    clinic: row?.name ?? "Clinic",
    link: inviteUrl,
  });
  return whatsappShareUrl(phone, message);
}

export interface CreateAppointmentInput {
  patientName: string;
  phone?: string;
  scheduledFor: string;
  templateId: string;
  locale: string;
}

export async function createAppointment(
  doctorContext: CurrentDoctor,
  input: CreateAppointmentInput,
): Promise<
  | { ok: true; appointmentId: string; inviteUrl: string; whatsappUrl: string | null }
  | { ok: false; error: string }
> {
  const scheduledFor = new Date(input.scheduledFor);
  if (Number.isNaN(scheduledFor.getTime())) {
    return { ok: false, error: "Choose a valid appointment date and time." };
  }
  if (input.patientName.trim().length === 0) {
    return { ok: false, error: "Patient name is required." };
  }

  const token = createToken();

  return db.transaction(async (tx) => {
    const [createdPatient] = await tx
      .insert(patient)
      .values({
        clinicId: doctorContext.clinicId,
        firstName: input.patientName.trim().slice(0, 80),
        phoneCipher: input.phone?.trim() ? encryptString(input.phone.trim()) : null,
      })
      .returning({ id: patient.id });

    const [createdAppointment] = await tx
      .insert(appointment)
      .values({
        clinicId: doctorContext.clinicId,
        doctorId: doctorContext.id,
        patientId: createdPatient.id,
        scheduledFor,
      })
      .returning({ id: appointment.id });

    const [session] = await tx
      .insert(interviewSession)
      .values({
        appointmentId: createdAppointment.id,
        templateId: input.templateId,
        locale: isLocale(input.locale) ? input.locale : "en",
        status: "invited",
      })
      .returning({ id: interviewSession.id });

    await createInvitation(tx, session.id, token, invitationExpiry());

    await appendAuditTx(tx, {
      clinicId: doctorContext.clinicId,
      actorType: "doctor",
      actorId: doctorContext.id,
      action: "appointment.created",
      subjectType: "appointment",
      subjectId: createdAppointment.id,
      metadata: {
        templateId: input.templateId,
        sessionId: session.id,
        whatsappPrepared: Boolean(input.phone?.trim()),
      },
    });

    const origin = canonicalOrigin(process.env.APP_ORIGIN, "http://127.0.0.1:3000");
    const inviteUrl = `${origin}/i/${token}`;
    const locale = isLocale(input.locale) ? input.locale : "en";
    return {
      ok: true as const,
      appointmentId: createdAppointment.id,
      inviteUrl,
      whatsappUrl: await prepareWhatsappUrl(
        tx,
        doctorContext.clinicId,
        input.phone?.trim() || null,
        locale,
        inviteUrl,
      ),
    };
  });
}

export interface ClinicMetrics {
  total: number;
  completed: number;
  escalated: number;
  inProgress: number;
  invited: number;
  averageVerifiedRatio: number;
  unverifiedItems: number;
  corrections: number;
}

export async function clinicMetrics(
  doctorContext: CurrentDoctor,
): Promise<ClinicMetrics> {
  const [counts] = await db
    .select({
      total: sql<number>`count(*)::int`,
      completed: sql<number>`count(*) filter (where ${interviewSession.status} in ('completed'))::int`,
      escalated: sql<number>`count(*) filter (where ${interviewSession.status} = 'escalated')::int`,
      inProgress: sql<number>`count(*) filter (where ${interviewSession.status} = 'in_progress')::int`,
      invited: sql<number>`count(*) filter (where ${interviewSession.status} = 'invited')::int`,
    })
    .from(interviewSession)
    .innerJoin(appointment, eq(appointment.id, interviewSession.appointmentId))
    .where(eq(appointment.clinicId, doctorContext.clinicId));

  const [quality] = await db
    .select({
      verified: sql<number>`coalesce(sum((${reportTable.quality}->>'verified')::int), 0)::int`,
      unverified: sql<number>`coalesce(sum((${reportTable.quality}->>'unverified')::int), 0)::int`,
      total: sql<number>`coalesce(sum((${reportTable.quality}->>'total')::int), 0)::int`,
    })
    .from(reportTable)
    .innerJoin(interviewSession, eq(interviewSession.id, reportTable.interviewSessionId))
    .innerJoin(appointment, eq(appointment.id, interviewSession.appointmentId))
    .where(eq(appointment.clinicId, doctorContext.clinicId));

  const [revisions] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(reportRevision)
    .innerJoin(reportItemTable, eq(reportItemTable.id, reportRevision.reportItemId))
    .innerJoin(reportTable, eq(reportTable.id, reportItemTable.reportId))
    .innerJoin(interviewSession, eq(interviewSession.id, reportTable.interviewSessionId))
    .innerJoin(appointment, eq(appointment.id, interviewSession.appointmentId))
    .where(eq(appointment.clinicId, doctorContext.clinicId));

  const total = counts?.total ?? 0;
  const verified = quality?.verified ?? 0;
  const qualityTotal = quality?.total ?? 0;

  return {
    total,
    completed: counts?.completed ?? 0,
    escalated: counts?.escalated ?? 0,
    inProgress: counts?.inProgress ?? 0,
    invited: counts?.invited ?? 0,
    averageVerifiedRatio: qualityTotal === 0 ? 0 : verified / qualityTotal,
    unverifiedItems: quality?.unverified ?? 0,
    corrections: revisions?.count ?? 0,
  };
}

export async function reissueInvitation(
  doctorContext: CurrentDoctor,
  appointmentId: string,
): Promise<
  { ok: true; inviteUrl: string; whatsappUrl: string | null } | { ok: false; error: string }
> {
  const token = createToken();

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        sessionId: interviewSession.id,
        status: interviewSession.status,
        locale: interviewSession.locale,
        clinicId: appointment.clinicId,
        phoneCipher: patient.phoneCipher,
      })
      .from(appointment)
      .innerJoin(interviewSession, eq(interviewSession.appointmentId, appointment.id))
      .innerJoin(patient, eq(patient.id, appointment.patientId))
      .where(eq(appointment.id, appointmentId))
      .limit(1);

    if (!row || row.clinicId !== doctorContext.clinicId) {
      return { ok: false as const, error: "Appointment not found." };
    }
    if (["completed", "escalated", "abandoned"].includes(row.status)) {
      return { ok: false as const, error: "This interview is already closed." };
    }

    await tx
      .update(invitation)
      .set({ consumedAt: new Date() })
      .where(
        and(
          eq(invitation.interviewSessionId, row.sessionId),
          isNull(invitation.consumedAt),
        ),
      );

    await createInvitation(tx, row.sessionId, token, invitationExpiry());

    await appendAuditTx(tx, {
      clinicId: row.clinicId,
      actorType: "doctor",
      actorId: doctorContext.id,
      action: "invitation.reissued",
      subjectType: "interview_session",
      subjectId: row.sessionId,
      metadata: { whatsappPrepared: Boolean(row.phoneCipher) },
    });

    const origin = canonicalOrigin(process.env.APP_ORIGIN, "http://127.0.0.1:3000");
    const inviteUrl = `${origin}/i/${token}`;
    return {
      ok: true as const,
      inviteUrl,
      whatsappUrl: await prepareWhatsappUrl(
        tx,
        row.clinicId,
        row.phoneCipher ? decryptString(row.phoneCipher) : null,
        isLocale(row.locale) ? row.locale : "en",
        inviteUrl,
      ),
    };
  });
}

export async function clinicName(clinicId: string): Promise<string> {
  const [row] = await db
    .select({ name: clinic.name })
    .from(clinic)
    .where(eq(clinic.id, clinicId))
    .limit(1);
  return row?.name ?? "Clinic";
}
