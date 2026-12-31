import { bookedAppointment, visitForAnswers, whyClosed } from "@/lib/visit-for-answers";
import type { Locale } from "@/packages/clinical-protocol";
import { assertOwnPassword } from "./accounts";
import { patientAppointments } from "./appointments";
import { activeConsent } from "./consent";
import { isUuid } from "./doctors";
import { AppError } from "./errors";
import { passOpens, reportPass } from "./report-pass";
import { ownSubmission, patientReport, reportHolder, saveReport } from "./reports";

/** Why a visit does not take a summary. Any other failure can be tried again. */
const REFUSALS = [
  "not_confirmed",
  "appointment_has_report",
  "too_late_to_add_report",
  "report_already_attached",
];

/** What the page of one saved report shows. */
async function reportView(
  patientId: string,
  submissionId: string,
  asks: { appointment?: string; refused?: string; locale: Locale },
) {
  const { status, version, content } = await patientReport(patientId, submissionId);
  // Used only as a well-formed id; what the patient sees comes from their own visits.
  const requested =
    asks.appointment && isUuid(asks.appointment) ? asks.appointment : undefined;
  const [consent, holder, visits] = await Promise.all([
    activeConsent(patientId),
    reportHolder(patientId, submissionId),
    requested || (!asks.appointment && status === "submitted")
      ? patientAppointments(patientId)
      : [],
  ]);
  const asked = visits.find((visit) => visit.id === requested);
  const closed = requested && !asked?.canAddReport ? whyClosed(asked) : null;
  const target = requested
    ? !closed && asked
    : visitForAnswers(visits, content.templateId);
  // One doctor at a time: a summary a visit holds already is only updated there.
  const free = !holder.doctorName;
  const refusal =
    free && closed
      ? closed
      : asks.refused && (free || asks.refused === "report_already_attached")
        ? (REFUSALS.find((code) => code === asks.refused) ?? "server_error")
        : null;
  return {
    submissionId,
    status,
    version,
    content,
    holder,
    sendTo: free && target ? bookedAppointment(target, !requested, asks.locale) : null,
    consented: Boolean(consent),
    refusal,
  };
}

export type ReportPageView = Awaited<ReturnType<typeof reportView>>;

export interface OpenedReport {
  view: ReportPageView;
  pass: string;
}

/**
 * One saved report, for the patient who gives their password, or the pass that they got
 * for it. Nothing is read, and no reading is recorded, before that.
 */
export async function openReport(
  patientId: string,
  submissionId: string,
  key: { password?: string; pass?: string },
  asks: { appointment?: string; refused?: string; locale: Locale },
): Promise<OpenedReport> {
  const { status } = await ownSubmission(patientId, submissionId);
  // Not saved yet: the intake page has the questions and the summary to approve.
  if (status === "in_progress" || status === "ready")
    throw new AppError("not_found", 404);
  let { pass } = key;
  if (key.password) {
    await assertOwnPassword(patientId, key.password);
    pass = reportPass(patientId, submissionId);
  } else if (!pass || !passOpens(pass, patientId, submissionId)) {
    throw new AppError("password_needed", 403);
  }
  return { view: await reportView(patientId, submissionId, asks), pass };
}

/**
 * What the patient approved on their screen: the summary they have just finished, or a
 * change to a report that they opened. Both screens have the pass. Even a save without a
 * change tells which warning the report has, so one whose answer got lost can be repeated.
 */
export async function saveApproved(
  patientId: string,
  submissionId: string,
  edits: Record<string, unknown>,
  pass: string,
) {
  await ownSubmission(patientId, submissionId);
  if (!passOpens(pass, patientId, submissionId)) {
    throw new AppError("password_needed", 403);
  }
  const saved = await saveReport(patientId, submissionId, edits);
  return { ...saved, pass: reportPass(patientId, submissionId) };
}
