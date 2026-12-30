import RecordCard from "@/components/RecordCard";
import { orNotFound } from "@/lib/server/page";
import { patientHistory } from "@/lib/server/records";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function PatientHistory({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePage("doctor");
  const { patient, records, shared, canTranslate } = await orNotFound(
    patientHistory(user.id, (await params).id),
  );

  return (
    <div className="wrap page medium" dir="ltr">
      <h1>{patient.fullName}</h1>
      <p className="muted">
        {shared
          ? "Completed visits with every doctor, newest first."
          : "The patient has not agreed to share earlier visits. Only your own completed visits with them are shown."}
      </p>
      <div className="stack">
        {records.length === 0 ? (
          <div className="empty">No completed visits yet.</div>
        ) : (
          records.map((entry) => (
            <RecordCard
              key={entry.appointmentId}
              entry={entry}
              locale="en"
              audience="doctor"
              canTranslate={canTranslate}
            />
          ))
        )}
      </div>
    </div>
  );
}
