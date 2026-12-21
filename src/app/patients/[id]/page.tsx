import LifeLog from "@/components/LifeLog";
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
  const { patient, log, shared } = await orNotFound(
    patientHistory(user.id, (await params).id),
  );

  return (
    <div className="wrap page medium" dir="ltr">
      <h1>{patient.fullName}</h1>
      <p className="muted">
        {shared
          ? "Lifelong log, newest first: every visit with every doctor, what they noted and prescribed, and each symptom report."
          : "The patient has withdrawn consent to share earlier visits. Only your own visits with them are shown."}
      </p>
      <LifeLog entries={log} locale="en" viewer="doctor" />
    </div>
  );
}
