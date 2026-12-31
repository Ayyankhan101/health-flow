import { intakeTemplateFor, type Locale } from "@/packages/clinical-protocol";
import { payByText } from "./pay-by";
import { formatInClinicTime } from "./time";

/** The visit that answers are for, as the patient's pages show it. */
export interface BookedAppointment {
  id: string;
  doctorName: string;
  specialty: string;
  /** Formatted on the server: browsers and Node format some languages differently. */
  when: string;
  /** The page chose this visit; the patient did not come from it. */
  picked: boolean;
  /** For a visit that is not paid: how long its time is kept, or that it no longer is. */
  payBy: string | null;
}

/**
 * The visit that answers are for when the patient did not say: the soonest one that
 * still takes answers. A draft names the questions it was asked (`templateId`), and
 * never goes to a doctor of another field unasked.
 */
export function visitForAnswers<
  Visit extends { startsAt: Date; specialty: string; canAddReport: boolean },
>(visits: Visit[], templateId: string | null): Visit | null {
  const fitting = visits.filter(
    (visit) =>
      visit.canAddReport &&
      (templateId === null || intakeTemplateFor(visit.specialty).id === templateId),
  );
  return fitting.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0] ?? null;
}

/** Why a visit named by the patient takes no answers, in the order the server checks it. */
export function whyClosed(
  visit: { status: string; submissionId: string | null } | undefined,
): string {
  if (!visit) return "not_found";
  if (visit.status !== "confirmed") return "not_confirmed";
  return visit.submissionId ? "appointment_has_report" : "too_late_to_add_report";
}

export function bookedAppointment(
  visit: {
    id: string;
    doctorName: string;
    specialty: string;
    startsAt: Date;
    payBy: Date | null;
    lapsed: boolean;
  },
  picked: boolean,
  locale: Locale,
): BookedAppointment {
  return {
    id: visit.id,
    doctorName: visit.doctorName,
    // Under the name its questions have: some doctors are stored with an older one.
    specialty: intakeTemplateFor(visit.specialty).specialty ?? visit.specialty,
    when: formatInClinicTime(visit.startsAt.toISOString(), locale),
    picked,
    payBy: payByText(visit, locale),
  };
}
