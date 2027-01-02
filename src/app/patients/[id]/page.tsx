import Avatar from "@/components/Avatar";
import PersonFacts from "@/components/PersonFacts";
import { OpenWhilePrinting } from "@/components/PrintButton";
import RecordCard from "@/components/RecordCard";
import { demoPhotos } from "@/lib/server/demo-photos";
import { orNotFound } from "@/lib/server/page";
import { patientHistory } from "@/lib/server/records";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function PatientHistory({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requirePage("doctor", `/patients/${id}`);
  const { patient, records, shared, consented, canTranslate } = await orNotFound(
    patientHistory(user.id, id),
  );
  const photos = await demoPhotos([id]);

  return (
    <div className="wrap page medium" dir="ltr">
      <div className="person">
        <Avatar name={patient.fullName} photo={photos[id]} />
        <h1>{patient.fullName}</h1>
      </div>
      <p className="muted">
        {shared
          ? "Completed visits with every doctor, newest first. Other doctors' visits close when your appointment ends."
          : consented
            ? "Only your own completed visits are shown. Other doctors' visits are open from the booking (and its payment, if one is due) until your appointment ends, at the latest 30 minutes after its planned time."
            : "There is no permission from the patient now to share earlier visits. Only your own completed visits with them are shown."}
      </p>
      {/* Only these facts go to the page: the profile also holds the email and mobile. */}
      <div className="panel">
        <PersonFacts
          dateOfBirth={patient.dateOfBirth}
          knownConditions={patient.knownConditions}
          locale="en"
          audience="doctor"
        />
      </div>
      {records.length === 0 ? (
        <div className="empty">No completed visits yet.</div>
      ) : (
        <section className="record-group">
          <h2>Past visits</h2>
          <p className="muted noprint">
            The title of a visit is the patient&apos;s complaint, where there is a report.
            Press a visit to read what the doctor wrote.
          </p>
          <div className="panel record-rows">
            {records.map((entry, index) => (
              <RecordCard
                key={entry.appointmentId}
                entry={entry}
                locale="en"
                audience="doctor"
                canTranslate={canTranslate}
                open={index === 0}
              />
            ))}
          </div>
        </section>
      )}
      <OpenWhilePrinting />
    </div>
  );
}
