import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  doctorProfile,
  userAccount,
  type AppointmentStatus,
} from "@/db/schema";
import {
  awaitsPayment,
  consultationFee,
  paymentsOn,
  type Fee,
} from "@/packages/payments";
import { canAddReport, visitOptions } from "./appointments";
import { isApprovedDoctor, isUuid } from "./doctors";
import { AppError } from "./errors";

export interface PatientVisit {
  id: string;
  doctorId: string;
  doctorName: string;
  specialty: string;
  startsAt: Date;
  durationMinutes: number;
  status: AppointmentStatus;
  /** The report the patient sent for this visit, if any. */
  submissionId: string | null;
  /** True while the patient can still send one. */
  canAddReport: boolean;
  /** The call is open now. */
  canJoin: boolean;
  /** While the call is not open yet: when it will be. */
  opensAt: Date | null;
  awaitsPayment: boolean;
  /** This visit has a fee, paid or not. Without one there is no pay step to show. */
  hasFee: boolean;
  fee: Fee;
}

/** The patient's own visit; anyone else's is not found. */
export async function patientVisit(
  patientId: string,
  appointmentId: string,
  now: Date = new Date(),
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
        })
        .from(appointment)
        .innerJoin(userAccount, eq(userAccount.id, appointment.doctorId))
        .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
        .where(eq(appointment.id, appointmentId))
    : [];
  if (!row || row.patientId !== patientId) throw new AppError("not_found", 404);

  const options = visitOptions(row, await isApprovedDoctor(db, row.doctorId), now);
  const { patientId: _owner, paymentDue, paidAt, ...visit } = row;
  return {
    ...visit,
    canAddReport: canAddReport(row, now),
    canJoin: options.canJoin,
    opensAt: options.opensAt,
    awaitsPayment: awaitsPayment({ paymentDue, paidAt }),
    hasFee: paymentDue && paymentsOn(),
    fee: consultationFee(),
  };
}
