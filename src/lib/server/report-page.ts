import { decryptString, encryptString } from "@/lib/crypto";
import { bookedAppointment, visitForAnswers, whyClosed } from "@/lib/visit-for-answers";
import type { Locale } from "@/packages/clinical-protocol";
import { SESSION_MAX_MS } from "@/packages/tenancy";
import { assertOwnPassword } from "./accounts";
import { patientAppointments } from "./appointments";
import { activeConsent } from "./consent";
import { isUuid } from "./doctors";
import { AppError } from "./errors";
import { ownSubmission, patientReport, reportHolder, saveReport } from "./reports";

/** Why a visit does not take a summary. Any other failure can be tried again. */
const REFUSALS = [
  "not_confirmed",
  "appointment_has_report",
  "too_late_to_add_report",
  "report_already_attached",
];

const PASS = "report-pass:";

/**
 * Shows that this patient has given their password for this report. The page that shows
 * the report keeps it in its memory only, so it is gone when the page is.
 */
function reportPass(patientId: string, submissionId: string): string {
  const until = Date.now() + SESSION_MAX_MS;
  return encryptString(PASS + JSON.stringify([patientId, submissionId, until]));
}

function passOpens(pass: string, patientId: string, submissionId: string): boolean {
  try {
    const opened = decryptString(pass);
    if (!opened.startsWith(PASS)) return false;
    const [who, report, until] = JSON.parse(opened.slice(PASS.length)) as unknown[];
    return who === patientId && report === submissionId && Date.now() < Number(until);
  } catch {
    return false;
  }
}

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
 * What the patient approved on their screen. The first time it is the summary they have
 * just finished; after that it is a report that opens with the password, so changing it
 * takes the pass. Even a save without a change tells which warning the report has.
 */
export async function saveApproved(
  patientId: string,
  submissionId: string,
  edits: Record<string, unknown>,
  pass: string,
) {
  const { status } = await ownSubmission(patientId, submissionId);
  if (status === "submitted" && !passOpens(pass, patientId, submissionId)) {
    throw new AppError("password_needed", 403);
  }
  const { redFlag } = await saveReport(patientId, submissionId, edits);
  return { redFlag, pass: reportPass(patientId, submissionId) };
}
