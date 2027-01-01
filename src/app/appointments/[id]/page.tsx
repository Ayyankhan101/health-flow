import ActionButton from "@/components/ActionButton";
import Avatar from "@/components/Avatar";
import ConsultForm from "@/components/ConsultForm";
import DoctorCall from "@/components/DoctorCall";
import DoctorReport from "@/components/DoctorReport";
import Link from "@/components/Link";
import PatientVisitPage from "@/components/PatientVisit";
import { callOpensAt } from "@/lib/server/appointments";
import { latestNote, latestPrescription } from "@/lib/server/consultation";
import { demoPhotos } from "@/lib/server/demo-photos";
import { AppError } from "@/lib/server/errors";
import { filesForDoctor } from "@/lib/server/files";
import { orNotFound } from "@/lib/server/page";
import { canReadHistory, hasHistory, patientForDoctor } from "@/lib/server/records";
import {
  appointmentReport,
  auditVisitRead,
  doctorsAppointment,
} from "@/lib/server/review";
import { requirePage } from "@/lib/server/session";
import { visitEndsAt } from "@/lib/server/visit-payment";
import { formatInClinicTime } from "@/lib/time";
import { awaitsPayment } from "@/packages/payments";

export const dynamic = "force-dynamic";

/** The doctor's side of one appointment: report, review, notes, prescription. */
export default async function Consultation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sent?: string | string[] }>;
}) {
  const { id } = await params;
  const user = await requirePage("doctor", "patient", `/appointments/${id}`);
  if (user.role === "patient") {
    const justSent = (await searchParams).sent !== undefined;
    return <PatientVisitPage patientId={user.id} id={id} justSent={justSent} />;
  }
  const row = await orNotFound(doctorsAppointment(user.id, id));
  if (row.status === "missed") return <MissedVisit row={row} />;
  if (awaitsPayment(row)) return <AwaitingPayment row={row} />;
  const report = await appointmentReport(user.id, id).catch((error: unknown) => {
    if (error instanceof AppError && error.code === "no_report") return null;
    throw error;
  });
  await auditVisitRead(user.id, id);
  // Offered only when the page has something to show, so it never leads nowhere.
  const history =
    (await canReadHistory(user.id, row.patientId)) &&
    (await hasHistory(user.id, row.patientId));
  const photos = await demoPhotos([row.patientId]);
  const patient = await patientForDoctor(user.id, row.patientId);
  const [files, note, prescription] = await Promise.all([
    filesForDoctor(user.id, row.id),
    latestNote(row.id),
    latestPrescription(row.id),
  ]);
  const over = new Date() >= visitEndsAt(row);
  const notesFrom = callOpensAt(row.startsAt);

  return (
    <div className="wrap page medium" dir="ltr">
      <div className="person">
        <Avatar name={patient.fullName} photo={photos[row.patientId]} />
        <h1>{patient.fullName}</h1>
      </div>
      <p className="muted">
        {formatInClinicTime(row.startsAt.toISOString())} (PKT) · {row.status}
      </p>
      <div className="tools">
        {row.status === "confirmed" && (
          <>
            <DoctorCall
              visit={{ ...row, status: "confirmed" }}
              unreviewed={Boolean(report && !report.reviewed)}
            />
            <CloseVisit id={row.id} over={over} />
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
            {patient.knownConditions === null ? (
              <dd className="quiet">Shown only until the appointment ends.</dd>
            ) : (
              <dd dir="auto">{patient.knownConditions || "Not given"}</dd>
            )}
          </div>
        </dl>
      </div>

      <section className="stack visit-report">
        <h2>Symptom report</h2>
        {report ? (
          <DoctorReport appointmentId={row.id} report={report} />
        ) : (
          <p className="quiet">No report was attached to this visit.</p>
        )}
      </section>

      <section className="panel stack">
        <h2>Files from earlier visits</h2>
        {files === null ? (
          <p className="quiet">
            Shown only while this appointment is open and the patient allows it.
          </p>
        ) : files.length === 0 ? (
          <p className="quiet">The patient has not added any.</p>
        ) : (
          <ul className="stack file-links">
            {files.map((file) => (
              <li key={file.id}>
                {/* Not our Link: it must not fetch a file before the doctor opens it. */}
                <a
                  className="teal"
                  href={`/api/appointments/${row.id}/files/${file.id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <bdi>{file.name}</bdi>
                </a>{" "}
                <span className="small muted">
                  added {formatInClinicTime(file.uploadedAt.toISOString())} (PKT)
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {(row.status === "confirmed" || row.status === "completed") && (
        <div className="panel stack">
          <h2>Consultation</h2>
          {row.status === "confirmed" && notesFrom > new Date() ? (
            <p className="quiet">
              You can write notes and complete the visit from{" "}
              {formatInClinicTime(notesFrom.toISOString())} (PKT).
            </p>
          ) : (
            <>
              {row.status === "confirmed" && report && !report.reviewed && (
                <p className="warn">
                  Review the report before completing the consultation.
                </p>
              )}
              {row.status === "confirmed" && files && files.length > 0 && (
                <p className="quiet">
                  The patient&apos;s files close when you complete the visit, and at the
                  latest 30 minutes after its time. Copy what you need into your notes.
                </p>
              )}
              {prescription && prescription.items.length === 0 && (
                <p className="muted">
                  Prescription withdrawn on{" "}
                  {formatInClinicTime(prescription.issuedAt.toISOString())} (PKT).
                </p>
              )}
              <ConsultForm
                appointmentId={row.id}
                completed={row.status === "completed"}
                note={note}
                prescription={prescription?.items ?? []}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Ends a visit that did not happen: missed once its time is over, or cancelled. */
function CloseVisit({ id, over }: { id: string; over: boolean }) {
  return (
    <>
      {over && (
        <ActionButton
          url={`/api/appointments/${id}/missed`}
          ask="Mark this visit as missed? Notes and a prescription cannot be written afterwards."
          className="btn outline"
        >
          Mark missed
        </ActionButton>
      )}
      <ActionButton
        url={`/api/appointments/${id}/cancel`}
        ask="Cancel this visit? Its time is taken out of your availability."
        className="btn danger"
      >
        Cancel visit
      </ActionButton>
    </>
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
  row: { id: string; startsAt: Date; durationMinutes: number; status: string };
}) {
  // From here on the patient cannot pay any more, so there is nothing to wait for.
  const over = new Date() >= visitEndsAt(row);
  const cancelled = row.status === "cancelled";
  return (
    <div className="wrap page medium" dir="ltr">
      <h1>{cancelled ? "Cancelled visit" : "Awaiting payment"}</h1>
      <p className="muted">
        {formatInClinicTime(row.startsAt.toISOString())} (PKT) · {row.status}
      </p>
      <div className="panel stack">
        <p className="quiet">
          {cancelled
            ? "It was cancelled before the patient paid."
            : over
              ? "The patient did not pay before this visit was over."
              : "The patient has not paid yet. Their report and history reach you as soon as they do."}
        </p>
        {row.status === "confirmed" && (
          <div className="tools">
            <CloseVisit id={row.id} over={over} />
          </div>
        )}
      </div>
    </div>
  );
}
