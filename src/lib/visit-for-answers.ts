import { intakeTemplateFor, type Locale } from "@/packages/clinical-protocol";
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

export function bookedAppointment(
  visit: { id: string; doctorName: string; specialty: string; startsAt: Date },
  picked: boolean,
  locale: Locale,
): BookedAppointment {
  return {
    id: visit.id,
    doctorName: visit.doctorName,
    specialty: visit.specialty,
    when: formatInClinicTime(visit.startsAt.toISOString(), locale),
    picked,
  };
}
