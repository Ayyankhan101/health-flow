import { and, desc, eq, gt, gte, isNull, lt, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import { dataMode } from "@/db/config";
import {
  appointment,
  availabilitySlot,
  doctorProfile,
  symptomSubmission,
  userAccount,
  type AppointmentStatus,
  type Role,
} from "@/db/schema";
import { getTemplate, type SpecialtyName } from "@/packages/clinical-protocol";
import { awaitsPayment, paymentsOn } from "@/packages/payments";
import { holdActivePatient, holdPatient } from "./accounts";
import { appendAudit, appendAuditTx, type Tx } from "./audit";
import { activeConsent, holdConsent } from "./consent";
import {
  assertApprovedDoctor,
  holdApprovedDoctor,
  isApprovedDoctor,
  isUuid,
  paymentLapsed,
} from "./doctors";
import { AppError, uniqueViolation } from "./errors";
import { LIST_LIMIT } from "./limits";
import { notify } from "./notifications";
import {
  lockReport,
  ownSubmission,
  patientReport,
  redFlagFor,
  type RedFlag,
} from "./reports";
import { assertVerified } from "./verification";
import { paymentOptions, visitEndsAt } from "./visit-payment";

const RESCHEDULE_CUTOFF_MS = 2 * 60 * 60 * 1000;
/** The call opens a little before the booked time. */
export const JOIN_EARLY_MS = 10 * 60 * 1000;
/** And stays open this long after its end, because visits run late. */
export const OVERRUN_MS = 30 * 60 * 1000;

const CONFLICTS: Record<string, string> = {
  appointment_doctor_time_unique: "slot_taken",
  appointment_patient_time_unique: "patient_busy",
  appointment_submission_unique: "report_already_attached",
};

/** The database is the last word on double booking; say which rule it applied. */
async function explainingConflicts<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const code = CONFLICTS[uniqueViolation(error) ?? ""];
    if (code) throw new AppError(code, 409);
    throw error;
  }
}

/** The time a patient asked for, theirs to use, and the visit that had to give it up. */
async function bookableSlot(tx: Tx, patientId: string, slotId: string, now: Date) {
  const [slot] = isUuid(slotId)
    ? await tx.select().from(availabilitySlot).where(eq(availabilitySlot.id, slotId))
    : [];
  if (!slot) throw new AppError("slot_not_found", 404);
  if (slot.startsAt <= now) throw new AppError("slot_in_past", 409);
  // Held, so a suspension cannot slip in between this check and the commit.
  await holdApprovedDoctor(tx, slot.doctorId);
  return { slot, lapsedId: await releaseLapsed(tx, patientId, slot, now) };
}

/**
 * Cancels another patient's visit in this time when its fee was not paid in time. One
 * doctor's bookings take turns here: two patients who move into each other's time would
 * otherwise each wait for the other. The caller writes `auditLapsed` at its end.
 */
async function releaseLapsed(
  tx: Tx,
  patientId: string,
  slot: { doctorId: string; startsAt: Date },
  now: Date,
): Promise<string | null> {
  if (!paymentsOn()) return null;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${slot.doctorId}))`);
  const inTheWay = and(
    eq(appointment.doctorId, slot.doctorId),
    eq(appointment.startsAt, slot.startsAt),
    ne(appointment.patientId, patientId),
    paymentLapsed(now),
  );
  const [found] = await tx
    .select({ id: appointment.id, patientId: appointment.patientId })
    .from(appointment)
    .where(inTheWay);
  if (!found) return null;
  // Like `holdPatient`, but an account removed meanwhile has taken its visit with it.
  await tx
    .select({ id: userAccount.id })
    .from(userAccount)
    .where(eq(userAccount.id, found.patientId))
    .for("key share");
  // Asked again in full: the visit may just have been paid, moved or cancelled.
  const [lapsed] = await tx
    .update(appointment)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(and(eq(appointment.id, found.id), inTheWay))
    .returning({ id: appointment.id });
  if (!lapsed) return null;
  await notify(tx, {
    userId: found.patientId,
    kind: "appointment_lapsed",
    appointmentId: lapsed.id,
  });
  await notify(tx, {
    userId: slot.doctorId,
    kind: "appointment_cancelled",
    appointmentId: lapsed.id,
  });
  return lapsed.id;
}

/**
 * Asked once the visit is written into its time. A doctor who cancels the visit that was
 * there takes the time out as well, and the write waited for that to finish. The time is
 * held from here on, so a doctor who takes it off the list waits and finds the visit.
 */
async function assertStillOffered(tx: Tx, slotId: string): Promise<void> {
  const [slot] = await tx
    .select({ id: availabilitySlot.id })
    .from(availabilitySlot)
    .where(eq(availabilitySlot.id, slotId))
    .for("key share");
  if (!slot) throw new AppError("slot_not_found", 404);
}

/** Who took the time is not written here: this visit belongs to another patient. */
async function auditLapsed(tx: Tx, lapsedId: string | null): Promise<void> {
  if (!lapsedId) return;
  await appendAuditTx(tx, {
    actorType: "system",
    actorId: null,
    action: "appointment.lapsed",
    subjectType: "appointment",
    subjectId: lapsedId,
  });
}

/** One patient cannot sit in two consultations that overlap. */
async function assertPatientFree(
  tx: Tx,
  patientId: string,
  slot: { startsAt: Date; durationMinutes: number },
  exceptId?: string,
): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${patientId}))`);
  const endsAt = new Date(slot.startsAt.getTime() + slot.durationMinutes * 60_000);
  const clash = await tx
    .select({ id: appointment.id })
    .from(appointment)
    .where(
      and(
        eq(appointment.patientId, patientId),
        eq(appointment.status, "confirmed"),
        exceptId ? ne(appointment.id, exceptId) : undefined,
        sql`${appointment.startsAt} < ${endsAt.toISOString()}::timestamptz`,
        sql`${appointment.startsAt} + ${appointment.durationMinutes} * interval '1 minute' > ${slot.startsAt.toISOString()}::timestamptz`,
      ),
    )
    .limit(1);
  if (clash.length > 0) throw new AppError("patient_busy", 409);
}

export async function findAppointment(appointmentId: string) {
  const [row] = isUuid(appointmentId)
    ? await db.select().from(appointment).where(eq(appointment.id, appointmentId))
    : [];
  if (!row) throw new AppError("not_found", 404);
  return row;
}

/** Checked under the lock: the patient can be removing these answers in another tab. */
async function holdSavedReport(tx: Tx, submissionId: string): Promise<void> {
  const { status } = await lockReport(tx, submissionId);
  if (status !== "submitted") throw new AppError("report_not_submitted", 409);
}

export async function bookAppointment(
  patientId: string,
  input: { slotId: string; submissionId?: string | null },
  now: Date = new Date(),
): Promise<{ id: string }> {
  const { submissionId } = input;
  await assertVerified(patientId);
  if (submissionId) {
    if (!(await activeConsent(patientId))) throw new AppError("consent_required", 403);
    await ownSubmission(patientId, submissionId);
  }

  return explainingConflicts(() =>
    db.transaction(async (tx) => {
      await holdActivePatient(tx, patientId);
      if (submissionId) {
        await holdSavedReport(tx, submissionId);
        await holdConsent(tx, patientId);
      }
      const { slot, lapsedId } = await bookableSlot(tx, patientId, input.slotId, now);
      await assertPatientFree(tx, patientId, slot);
      const [row] = await tx
        .insert(appointment)
        .values({
          patientId,
          doctorId: slot.doctorId,
          submissionId: submissionId ?? null,
          startsAt: slot.startsAt,
          durationMinutes: slot.durationMinutes,
          paymentDue: paymentsOn(),
          // The clock that `paymentLapsed` is asked with, not the database's own.
          createdAt: now,
        })
        .returning({ id: appointment.id });
      await assertStillOffered(tx, slot.id);
      await notify(tx, {
        userId: slot.doctorId,
        kind: "appointment_booked",
        appointmentId: row!.id,
      });
      await auditLapsed(tx, lapsedId);
      await appendAuditTx(tx, {
        actorType: "patient",
        actorId: patientId,
        action: "appointment.booked",
        subjectType: "appointment",
        subjectId: row!.id,
      });
      return { id: row!.id };
    }),
  );
}

/**
 * When the call and the notes of a visit open: a little before its time. A demo may
 * open them at any time (docs/adr/0024), so a tester need not wait for the visit.
 */
export const callOpensAt = (
  startsAt: Date,
  env: Record<string, string | undefined> = process.env,
) =>
  env.DEMO_CALL_ANYTIME === "1" && dataMode(env) === "demo"
    ? new Date(0)
    : new Date(startsAt.getTime() - JOIN_EARLY_MS);

/** The last moment of its call: a visit that nobody closed ends here at the latest. */
export const callClosesAt = (row: { startsAt: Date; durationMinutes: number }) =>
  new Date(visitEndsAt(row).getTime() + OVERRUN_MS);

/** What a page still offers for a visit; the server refuses the rest. */
export function visitOptions(
  row: { status: AppointmentStatus; startsAt: Date; durationMinutes: number },
  doctorApproved: boolean,
  now: Date,
) {
  const open = row.status === "confirmed" && doctorApproved;
  const untilStart = row.startsAt.getTime() - now.getTime();
  const opensAt = callOpensAt(row.startsAt);
  return {
    canJoin: open && now >= opensAt && now <= callClosesAt(row),
    /** While the call is not open yet: when it will be. */
    opensAt: open && now < opensAt ? opensAt : null,
    canMove: open && untilStart >= RESCHEDULE_CUTOFF_MS,
  };
}

/**
 * Once the visit has begun the doctor closes it: cancelled by the patient after that,
 * the doctor could no longer write the notes and the prescription. A suspended doctor
 * can write none, so that visit stays the patient's to cancel.
 */
const patientCanCancel = (
  row: { status: AppointmentStatus; startsAt: Date },
  doctorApproved: boolean,
  now: Date,
) => row.status === "confirmed" && (row.startsAt > now || !doctorApproved);

export async function cancelAppointment(
  actor: { id: string; role: Role },
  appointmentId: string,
  now: Date = new Date(),
): Promise<void> {
  const row = await findAppointment(appointmentId);
  const involved =
    actor.role === "admin" ||
    (actor.role === "patient" && row.patientId === actor.id) ||
    (actor.role === "doctor" && row.doctorId === actor.id);
  if (!involved) throw new AppError("not_found", 404);
  if (actor.role === "doctor") await assertApprovedDoctor(db, actor.id);
  // An admin follows the patient's rule: the doctor closes a visit that has begun.
  if (
    actor.role !== "doctor" &&
    !patientCanCancel(row, await isApprovedDoctor(db, row.doctorId), now)
  ) {
    throw new AppError("not_confirmed", 409);
  }

  await db.transaction(async (tx) => {
    await holdPatient(tx, row.patientId);
    const changed = await tx
      .update(appointment)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(and(eq(appointment.id, row.id), eq(appointment.status, "confirmed")))
      .returning({ id: appointment.id, startsAt: appointment.startsAt });
    if (changed.length === 0) throw new AppError("not_confirmed", 409);
    // A doctor who drops a visit does not want the same time booked again.
    if (actor.role === "doctor") {
      await tx
        .delete(availabilitySlot)
        .where(
          and(
            eq(availabilitySlot.doctorId, row.doctorId),
            eq(availabilitySlot.startsAt, changed[0]!.startsAt),
          ),
        );
    }
    // Whoever did not cancel is told.
    for (const userId of [row.patientId, row.doctorId]) {
      if (userId === actor.id) continue;
      await notify(tx, { userId, kind: "appointment_cancelled", appointmentId: row.id });
    }
    await appendAuditTx(tx, {
      actorType: actor.role,
      actorId: actor.id,
      action: "appointment.cancelled",
      subjectType: "appointment",
      subjectId: row.id,
    });
  });
}

/** Same doctor, another free slot, and not inside the last two hours. */
export async function rescheduleAppointment(
  patientId: string,
  appointmentId: string,
  slotId: string,
  now: Date = new Date(),
): Promise<void> {
  const row = await findAppointment(appointmentId);
  if (row.patientId !== patientId) throw new AppError("not_found", 404);
  if (row.status !== "confirmed") throw new AppError("not_confirmed", 409);
  if (row.startsAt.getTime() - now.getTime() < RESCHEDULE_CUTOFF_MS) {
    throw new AppError("too_late_to_reschedule", 409);
  }

  await explainingConflicts(() =>
    db.transaction(async (tx) => {
      await holdActivePatient(tx, patientId);
      const { slot, lapsedId } = await bookableSlot(tx, patientId, slotId, now);
      if (slot.doctorId !== row.doctorId) throw new AppError("wrong_doctor", 409);
      await assertPatientFree(tx, patientId, slot, row.id);
      const changed = await tx
        .update(appointment)
        .set({
          startsAt: slot.startsAt,
          durationMinutes: slot.durationMinutes,
          updatedAt: new Date(),
        })
        .where(and(eq(appointment.id, row.id), eq(appointment.status, "confirmed")))
        .returning({ id: appointment.id });
      if (changed.length === 0) throw new AppError("not_confirmed", 409);
      await assertStillOffered(tx, slot.id);
      await notify(tx, {
        userId: row.doctorId,
        kind: "appointment_rescheduled",
        appointmentId: row.id,
      });
      await auditLapsed(tx, lapsedId);
      await appendAuditTx(tx, {
        actorType: "patient",
        actorId: patientId,
        action: "appointment.rescheduled",
        subjectType: "appointment",
        subjectId: row.id,
      });
    }),
  );
}

/**
 * A report can be added while the appointment is open, holds none and the call has
 * not opened. After that the doctor must review before joining, so a late report
 * would block the call.
 */
export function canAddReport(
  row: { status: AppointmentStatus; submissionId: string | null; startsAt: Date },
  now: Date,
): boolean {
  return (
    row.status === "confirmed" &&
    row.submissionId === null &&
    now.getTime() < row.startsAt.getTime() - JOIN_EARLY_MS
  );
}

/** Puts the patient's own submitted report on one of their appointments. */
export async function attachReport(
  patientId: string,
  appointmentId: string,
  submissionId: string,
  now: Date = new Date(),
): Promise<void> {
  if (!(await activeConsent(patientId))) throw new AppError("consent_required", 403);
  const submission = await ownSubmission(patientId, submissionId);
  if (!isUuid(appointmentId)) throw new AppError("not_found", 404);

  await explainingConflicts(() =>
    db.transaction(async (tx) => {
      await holdActivePatient(tx, patientId);
      await holdSavedReport(tx, submission.id);
      await holdConsent(tx, patientId);
      const changed = await tx
        .update(appointment)
        .set({ submissionId: submission.id, updatedAt: new Date() })
        .where(
          and(
            eq(appointment.id, appointmentId),
            eq(appointment.patientId, patientId),
            eq(appointment.status, "confirmed"),
            isNull(appointment.submissionId),
            gt(appointment.startsAt, new Date(now.getTime() + JOIN_EARLY_MS)),
          ),
        )
        .returning({
          doctorId: appointment.doctorId,
          paymentDue: appointment.paymentDue,
          paidAt: appointment.paidAt,
        });

      if (changed.length === 0) {
        // The update cannot say which rule it broke, so read the row to explain.
        const [row] = await tx
          .select()
          .from(appointment)
          .where(
            and(eq(appointment.id, appointmentId), eq(appointment.patientId, patientId)),
          );
        if (!row) throw new AppError("not_found", 404);
        if (row.status !== "confirmed") throw new AppError("not_confirmed", 409);
        if (row.submissionId === submission.id) return;
        if (row.submissionId) throw new AppError("appointment_has_report", 409);
        throw new AppError("too_late_to_add_report", 409);
      }

      // The doctor has to read it before joining, so tell them now, not at call time.
      // An unpaid one they cannot open yet: the payment tells them instead.
      if (!awaitsPayment(changed[0]!)) {
        await notify(tx, {
          userId: changed[0]!.doctorId,
          kind: "report_attached",
          appointmentId,
        });
      }
      await appendAuditTx(tx, {
        actorType: "patient",
        actorId: patientId,
        action: "appointment.report_attached",
        subjectType: "appointment",
        subjectId: appointmentId,
        metadata: { submissionId: submission.id },
      });
    }),
  );
}

/**
 * The patient's own confirmed appointment that holds no report, and whether it still
 * takes one. `open` is false once the call is about to open, so a page can say so
 * instead of dropping it. Anything else, including a made-up id, is null.
 */
export async function appointmentForReport(
  patientId: string,
  appointmentId: string,
  now: Date = new Date(),
): Promise<{
  id: string;
  startsAt: Date;
  doctorId: string;
  doctorName: string;
  /** The doctor's field, which decides what the intake asks. */
  specialty: string;
  open: boolean;
} | null> {
  if (!isUuid(appointmentId)) return null;
  const [row] = await db
    .select({
      id: appointment.id,
      startsAt: appointment.startsAt,
      status: appointment.status,
      submissionId: appointment.submissionId,
      doctorId: appointment.doctorId,
      doctorName: userAccount.fullName,
      specialty: doctorProfile.specialty,
    })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.doctorId))
    .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
    .where(and(eq(appointment.id, appointmentId), eq(appointment.patientId, patientId)));
  if (!row || row.status !== "confirmed" || row.submissionId !== null) return null;
  return {
    id: row.id,
    startsAt: row.startsAt,
    doctorId: row.doctorId,
    doctorName: row.doctorName,
    specialty: row.specialty,
    open: canAddReport(row, now),
  };
}

/** The appointment the intake page may add answers to, or null for anything else. */
export async function reportableAppointment(
  patientId: string,
  appointmentId: string,
  now: Date = new Date(),
): Promise<{ id: string; startsAt: Date; doctorName: string } | null> {
  const found = await appointmentForReport(patientId, appointmentId, now);
  if (!found?.open) return null;
  return { id: found.id, startsAt: found.startsAt, doctorName: found.doctorName };
}

export async function markMissed(
  doctorId: string,
  appointmentId: string,
  now: Date = new Date(),
): Promise<void> {
  const row = await findAppointment(appointmentId);
  if (row.doctorId !== doctorId) throw new AppError("not_found", 404);
  await assertApprovedDoctor(db, doctorId);
  if (visitEndsAt(row) > now) {
    throw new AppError("not_over_yet", 409);
  }
  await db.transaction(async (tx) => {
    await holdPatient(tx, row.patientId);
    await holdApprovedDoctor(tx, doctorId);
    const changed = await tx
      .update(appointment)
      .set({ status: "missed", updatedAt: new Date() })
      .where(and(eq(appointment.id, row.id), eq(appointment.status, "confirmed")))
      .returning({ id: appointment.id });
    if (changed.length === 0) throw new AppError("not_confirmed", 409);
    await notify(tx, {
      userId: row.patientId,
      kind: "appointment_missed",
      appointmentId: row.id,
    });
    await appendAuditTx(tx, {
      actorType: "doctor",
      actorId: doctorId,
      action: "appointment.missed",
      subjectType: "appointment",
      subjectId: row.id,
    });
  });
}

export interface PatientAppointment {
  id: string;
  startsAt: Date;
  durationMinutes: number;
  status: AppointmentStatus;
  submissionId: string | null;
  reviewed: boolean;
  /** True while the patient can still send their symptom answers for it. */
  canAddReport: boolean;
  /** The call is open now. */
  canJoin: boolean;
  /** While the call is not open yet: when it will be. */
  opensAt: Date | null;
  /** Another time can still be chosen. */
  canMove: boolean;
  canCancel: boolean;
  /** The patient paid a fee for it. */
  paid: boolean;
  /** True while this visit has a fee the patient has not paid. */
  awaitsPayment: boolean;
  /** It can still be paid: not once its time is over. */
  canPay: boolean;
  /** While an unpaid visit keeps its time: until when. */
  payBy: Date | null;
  /** That is over: it can still be paid, but others can book the time. */
  lapsed: boolean;
  doctorId: string;
  doctorName: string;
  specialty: string;
}

/** The patient's visits: those still ahead first, the soonest on top, then the rest, newest first. */
export async function patientAppointments(
  patientId: string,
  now: Date = new Date(),
): Promise<PatientAppointment[]> {
  const rows = await db
    .select({
      id: appointment.id,
      startsAt: appointment.startsAt,
      durationMinutes: appointment.durationMinutes,
      status: appointment.status,
      submissionId: appointment.submissionId,
      reviewedAt: appointment.reviewedAt,
      paymentDue: appointment.paymentDue,
      paidAt: appointment.paidAt,
      createdAt: appointment.createdAt,
      doctorId: appointment.doctorId,
      doctorName: userAccount.fullName,
      specialty: doctorProfile.specialty,
      doctorStatus: doctorProfile.status,
      doctorActive: userAccount.active,
    })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.doctorId))
    .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
    .where(eq(appointment.patientId, patientId))
    .orderBy(desc(appointment.startsAt));
  const visits = rows.map(
    ({
      reviewedAt,
      paymentDue,
      paidAt,
      createdAt,
      doctorStatus,
      doctorActive,
      ...row
    }) => {
      const doctorApproved = doctorActive && doctorStatus === "approved";
      const owed = awaitsPayment({ paymentDue, paidAt });
      const payment = paymentOptions({ ...row, paymentDue, paidAt, createdAt }, now);
      const options = visitOptions(row, doctorApproved, now);
      return {
        ...row,
        canCancel: patientCanCancel(row, doctorApproved, now),
        reviewed: reviewedAt !== null,
        paid: paidAt !== null,
        awaitsPayment: owed,
        canAddReport: canAddReport(row, now),
        ...options,
        ...payment,
        canJoin: options.canJoin && (!owed || payment.canPay),
      };
    },
  );
  const ahead = (visit: (typeof visits)[number]) =>
    visit.status === "confirmed" &&
    visit.startsAt.getTime() + visit.durationMinutes * 60_000 > now.getTime();
  return [...visits.filter(ahead).reverse(), ...visits.filter((visit) => !ahead(visit))];
}

/**
 * The doctor's visits: those still to come first, the soonest on top, then those whose
 * time has passed, the newest first. The first `limit` of them are kept.
 */
export async function doctorAppointments(
  doctorId: string,
  filter: { status?: AppointmentStatus; day?: string } = {},
  now: Date = new Date(),
  limit: number = LIST_LIMIT,
) {
  await assertApprovedDoctor(db, doctorId);
  const over = sql`(${appointment.startsAt} + ${appointment.durationMinutes} * interval '1 minute' <= ${now.toISOString()}::timestamptz)`;
  const rows = await db
    .select({
      id: appointment.id,
      startsAt: appointment.startsAt,
      durationMinutes: appointment.durationMinutes,
      status: appointment.status,
      patientId: appointment.patientId,
      patientName: userAccount.fullName,
      submissionId: appointment.submissionId,
      redFlagRuleId: symptomSubmission.redFlagRuleId,
      reviewedAt: appointment.reviewedAt,
      paymentDue: appointment.paymentDue,
      paidAt: appointment.paidAt,
    })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.patientId))
    .leftJoin(symptomSubmission, eq(symptomSubmission.id, appointment.submissionId))
    .where(
      and(
        eq(appointment.doctorId, doctorId),
        filter.status ? eq(appointment.status, filter.status) : undefined,
        filter.day ? onClinicDay(filter.day) : undefined,
      ),
    )
    .orderBy(
      over,
      sql`case when ${over} then null else ${appointment.startsAt} end`,
      desc(appointment.startsAt),
    )
    .limit(limit);
  const shown = rows.map(
    ({ submissionId, redFlagRuleId, reviewedAt, paymentDue, paidAt, ...row }) => {
      // Until the patient pays, the doctor learns that a visit exists and nothing of its content.
      const locked = awaitsPayment({ paymentDue, paidAt });
      // A missed or cancelled visit opens nothing the patient reported.
      const stands = row.status === "confirmed" || row.status === "completed";
      return {
        ...row,
        awaitsPayment: locked,
        hasReport: !locked && submissionId !== null,
        redFlag: !locked && stands ? redFlagFor(redFlagRuleId) : null,
        reviewed: !locked && reviewedAt !== null,
      };
    },
  );
  // A flag comes from what the patient reported, so showing one is a clinical read.
  const flagged = shown.filter((row) => row.redFlag).map((row) => row.id);
  if (flagged.length > 0) {
    await appendAudit({
      actorType: "doctor",
      actorId: doctorId,
      action: "warning_flag.viewed",
      subjectType: "appointment",
      subjectId: null,
      metadata: { appointments: flagged },
    });
  }
  return shown;
}

export const clinicDayStart = (day: string) => new Date(`${day}T00:00:00+05:00`);

/**
 * Past visits that no doctor completed or marked as missed. One that may still be
 * running, because calls run late, is not among them yet.
 */
export const notClosed = (now: Date) =>
  and(
    eq(appointment.status, "confirmed"),
    sql`${appointment.startsAt} + ${appointment.durationMinutes} * interval '1 minute' <= ${new Date(now.getTime() - OVERRUN_MS).toISOString()}::timestamptz`,
  );

/** Appointments that start on this day in Pakistan. */
export function onClinicDay(day: string) {
  const start = clinicDayStart(day);
  return and(
    gte(appointment.startsAt, start),
    lt(appointment.startsAt, new Date(start.getTime() + 24 * 60 * 60_000)),
  );
}

/** Who and when, for the person running the service: no clinical content. */
export async function adminAppointments(
  filter: { status?: AppointmentStatus | "not closed"; day?: string } = {},
  now: Date = new Date(),
) {
  const patient = alias(userAccount, "patient");
  const doctor = alias(userAccount, "doctor");
  const rows = await db
    .select({
      id: appointment.id,
      startsAt: appointment.startsAt,
      status: appointment.status,
      patientName: patient.fullName,
      doctorName: doctor.fullName,
      doctorStanding: doctorProfile.status,
      doctorActive: doctor.active,
    })
    .from(appointment)
    .innerJoin(patient, eq(patient.id, appointment.patientId))
    .innerJoin(doctor, eq(doctor.id, appointment.doctorId))
    .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
    .where(
      and(
        filter.status === "not closed"
          ? notClosed(now)
          : filter.status && eq(appointment.status, filter.status),
        filter.day ? onClinicDay(filter.day) : undefined,
      ),
    )
    .orderBy(desc(appointment.startsAt))
    .limit(LIST_LIMIT);
  return rows.map(({ doctorStanding, doctorActive, ...row }) => ({
    ...row,
    canCancel: patientCanCancel(row, doctorActive && doctorStanding === "approved", now),
  }));
}

/** The newest submitted report that no live or finished visit already holds. */
export async function attachableReport(patientId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: symptomSubmission.id })
    .from(symptomSubmission)
    .where(
      and(
        eq(symptomSubmission.patientId, patientId),
        eq(symptomSubmission.status, "submitted"),
        sql`not exists (
          select 1 from ${appointment}
          where ${appointment.submissionId} = ${symptomSubmission.id}
            and ${appointment.status} in ('confirmed', 'completed')
        )`,
      ),
    )
    .orderBy(desc(symptomSubmission.submittedAt))
    .limit(1);
  return row?.id ?? null;
}

/**
 * The saved, unused report as the intake page offers it: when it was saved, and whether
 * it carries a warning. None of its words, because the summary asks for the password.
 */
export async function savedReportPreview(patientId: string): Promise<{
  submissionId: string;
  submittedAt: Date;
  warning: RedFlag["severity"] | null;
  /** The type of doctor it was answered for, or null when none was named. */
  specialty: SpecialtyName | null;
} | null> {
  const submissionId = await attachableReport(patientId);
  if (!submissionId) return null;
  const submission = await ownSubmission(patientId, submissionId);
  const report = await patientReport(patientId, submissionId);
  return {
    submissionId,
    submittedAt: submission.submittedAt ?? submission.createdAt,
    specialty: getTemplate(submission.templateId)?.specialty ?? null,
    warning: report.content.redFlag?.severity ?? null,
  };
}
