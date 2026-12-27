import Link from "next/link";
import ActionButton from "@/components/ActionButton";
import ConsultForm from "@/components/ConsultForm";
import Icon from "@/components/Icon";
import ReportForm from "@/components/ReportForm";
import DraftBlocks from "@/components/DraftBlocks";
import PatientVisitPage from "@/components/PatientVisit";
import ReportLines from "@/components/ReportLines";
import { latestNote, latestPrescription } from "@/lib/server/consultation";
import { AppError } from "@/lib/server/errors";
import { orNotFound } from "@/lib/server/page";
import { getPatientProfile } from "@/lib/server/profile";
import { canReadHistory } from "@/lib/server/records";
import {
  appointmentReport,
  auditVisitRead,
  doctorsAppointment,
} from "@/lib/server/review";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";
import { getSlot, RED_FLAG_RULES, REPORT_DISCLAIMER } from "@/packages/clinical-protocol";
import { awaitsPayment } from "@/packages/payments";

export const dynamic = "force-dynamic";

/** The doctor's side of one appointment: report, review, notes, prescription. */
export default async function Consultation({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePage("doctor", "patient");
  const { id } = await params;
  if (user.role === "patient") return <PatientVisitPage patientId={user.id} id={id} />;
  const row = await orNotFound(doctorsAppointment(user.id, id));
  if (row.status === "missed") return <MissedVisit row={row} />;
  if (awaitsPayment(row)) return <AwaitingPayment row={row} />;
  const report = await appointmentReport(user.id, id).catch((error: unknown) => {
    if (error instanceof AppError && error.code === "no_report") return null;
    throw error;
  });
  await auditVisitRead(user.id, id);
  const history = await canReadHistory(user.id, row.patientId);
  const patient = report?.patient ?? (await getPatientProfile(row.patientId));
  const [note, prescription] = await Promise.all([
    latestNote(row.id),
    latestPrescription(row.id),
  ]);
  const over = Date.now() > row.startsAt.getTime() + row.durationMinutes * 60_000;
  const flag = report?.content.redFlag;
  const rule = RED_FLAG_RULES.find((entry) => entry.id === flag?.ruleId);
  const missing =
    report?.content.items.filter((item) => item.status === "not_provided") ?? [];

  return (
    <div className="wrap page medium" dir="ltr">
      <h1>{patient.fullName}</h1>
      <p className="muted">
        {formatInClinicTime(row.startsAt.toISOString())} (PKT) · {row.status}
      </p>
      <div className="tools">
        {row.status === "confirmed" && (
          <>
            <Link className="btn" href={`/appointments/${row.id}/call`}>
              <Icon name="video" />
              Join the call
            </Link>
            {over && (
              <ActionButton
                url={`/api/appointments/${row.id}/missed`}
                ask="Mark this visit as missed?"
                className="btn outline"
              >
                Mark missed
              </ActionButton>
            )}
            <ActionButton
              url={`/api/appointments/${row.id}/cancel`}
              ask="Cancel this visit?"
              className="btn danger"
            >
              Cancel visit
            </ActionButton>
          </>
        )}
        {history && (
          <Link className="btn outline" href={`/patients/${row.patientId}`}>
            Patient history
          </Link>
        )}
      </div>

      <div className="panel">
        <dl className="twocol">
          <div>
            <dt>Date of birth</dt>
            <dd>{patient.dateOfBirth ?? "Not given"}</dd>
          </div>
          <div>
            <dt>Gender</dt>
            <dd>{patient.gender ?? "Not given"}</dd>
          </div>
          <div className="span">
            <dt>Known conditions</dt>
            <dd dir="auto">{patient.knownConditions || "Not given"}</dd>
          </div>
        </dl>
      </div>

      <div className="panel stack">
        <h2>Symptom report</h2>
        {!report ? (
          <p className="quiet">No report was attached to this visit.</p>
        ) : (
          <>
            <span className={report.reviewed ? "tag" : "tag pending"}>
              {report.reviewed ? "Reviewed by doctor" : "Not yet reviewed by doctor"}
            </span>
            {rule && (
              <p className="error" role="alert">
                Warning flag ({rule.severity}): {rule.id.replaceAll(/[._-]/g, " ")}
              </p>
            )}
            {missing.length > 0 && (
              <p className="warn">
                Missing:{" "}
                {missing
                  .map((item) => getSlot(item.slot)?.label.en ?? item.slot)
                  .join(", ")}
              </p>
            )}
            <ReportForm
              content={report.content}
              locale="en"
              quoteLabel="From the patient's words"
              saveUrl={`/api/appointments/${row.id}/review`}
              saveLabel={report.reviewed ? "Save changes" : "Mark as reviewed"}
              savedLabel="Report reviewed."
              askReason
              version={report.version}
            />
            <details open>
              <summary>The patient&apos;s three-block draft</summary>
              <DraftBlocks content={report.content} locale="en" viewer="doctor" />
            </details>
            <details>
              <summary>First AI draft</summary>
              <ReportLines content={report.original} locale="en" />
            </details>
            <p className="quiet">{REPORT_DISCLAIMER.en}</p>
          </>
        )}
      </div>

      {(row.status === "confirmed" || row.status === "completed") && (
        <div className="panel stack">
          <h2>Consultation</h2>
          {row.status === "confirmed" && report && !report.reviewed && (
            <p className="warn">Review the report before completing the consultation.</p>
          )}
          <ConsultForm
            appointmentId={row.id}
            completed={row.status === "completed"}
            note={note}
            prescription={prescription?.items ?? []}
          />
        </div>
      )}
    </div>
  );
}

/** A missed visit keeps its time on record and opens nothing of the patient's. */
function MissedVisit({ row }: { row: { startsAt: Date; status: string } }) {
  return (
    <div className="wrap page medium" dir="ltr">
      <h1>Missed visit</h1>
      <p className="muted">
        {formatInClinicTime(row.startsAt.toISOString())} (PKT) · {row.status}
      </p>
      <div className="panel">
        <p className="quiet">The patient&apos;s report is closed for a missed visit.</p>
      </div>
    </div>
  );
}

/** Until the patient pays, the doctor sees that a visit exists and nothing about its content. */
function AwaitingPayment({
  row,
}: {
  row: { id: string; startsAt: Date; status: string };
}) {
  return (
    <div className="wrap page medium" dir="ltr">
      <h1>Awaiting payment</h1>
      <p className="muted">
        {formatInClinicTime(row.startsAt.toISOString())} (PKT) · {row.status}
      </p>
      <div className="panel stack">
        <p className="quiet">
          The patient has not paid yet. Their report and history reach you as soon as they
          do.
        </p>
        {row.status === "confirmed" && (
          <ActionButton
            url={`/api/appointments/${row.id}/cancel`}
            ask="Cancel this visit?"
            className="btn danger"
          >
            Cancel visit
          </ActionButton>
        )}
      </div>
    </div>
  );
}
