import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  doctorProfile,
  symptomSubmission,
  userAccount,
  type AppointmentStatus,
} from "@/db/schema";
import {
  awaitsPayment,
  consultationFee,
  paymentsOn,
  type Fee,
} from "@/packages/payments";
import { isUuid } from "./doctors";
import { AppError } from "./errors";

/**
 * Where a visit stands for the patient:
 * describe (tell us your symptoms and check the draft), pay, then sent (the doctor has it).
 */
export type VisitStep = "describe" | "pay" | "sent";

export interface PatientVisit {
  id: string;
  doctorId: string;
  doctorName: string;
  specialty: string;
  startsAt: Date;
  durationMinutes: number;
  status: AppointmentStatus;
  submissionId: string | null;
  step: VisitStep;
  /** This visit has a fee, paid or not. Without one there is no pay step to show. */
  hasFee: boolean;
  fee: Fee;
}

/** The patient's own visit; anyone else's is not found. */
export async function patientVisit(
  patientId: string,
  appointmentId: string,
): Promise<PatientVisit> {
  const [row] = isUuid(appointmentId)
    ? await db
        .select({
          id: appointment.id,
          patientId: appointment.patientId,
          doctorId: appointment.doctorId,
          doctorName: userAccount.fullName,
          specialty: doctorProfile.specialty,
          startsAt: appointment.startsAt,
          durationMinutes: appointment.durationMinutes,
          status: appointment.status,
          submissionId: appointment.submissionId,
          paymentDue: appointment.paymentDue,
          paidAt: appointment.paidAt,
          reportStatus: symptomSubmission.status,
        })
        .from(appointment)
        .innerJoin(userAccount, eq(userAccount.id, appointment.doctorId))
        .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
        .leftJoin(symptomSubmission, eq(symptomSubmission.id, appointment.submissionId))
        .where(eq(appointment.id, appointmentId))
    : [];
  if (!row || row.patientId !== patientId) throw new AppError("not_found", 404);

  const { patientId: _owner, paymentDue, paidAt, reportStatus, ...visit } = row;
  const step: VisitStep =
    reportStatus !== "submitted"
      ? "describe"
      : awaitsPayment({ paymentDue, paidAt })
        ? "pay"
        : "sent";
  return { ...visit, step, hasFee: paymentDue && paymentsOn(), fee: consultationFee() };
}
