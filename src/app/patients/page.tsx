import Avatar from "@/components/Avatar";
import Link from "@/components/Link";
import { doctorPatients } from "@/lib/server/dashboard";
import { demoPhotos } from "@/lib/server/demo-photos";
import { orNotFound } from "@/lib/server/page";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

const when = (time: Date | null) => (time ? formatInClinicTime(time.toISOString()) : "—");

/** The people who booked this doctor, and nobody else's patients. */
export default async function MyPatients() {
  const user = await requirePage("doctor", "/patients");
  const patients = await orNotFound(doctorPatients(user.id));
  const photos = await demoPhotos(patients.map((patient) => patient.id));

  return (
    <div className="wrap page" dir="ltr">
      <h1>My patients</h1>
      <p className="muted">People with an appointment with you, coming or completed.</p>
      {patients.length === 0 ? (
        <div className="empty">Nobody has booked you yet.</div>
      ) : (
        <div className="panel scroll">
          <table>
            <thead>
              <tr>
                <th>Patient</th>
                <th>Completed</th>
                <th>Last (PKT)</th>
                <th>Next (PKT)</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {patients.map((patient) => (
                <tr key={patient.id}>
                  <td>
                    <span className="person">
                      <Avatar name={patient.name} photo={photos[patient.id]} />
                      <span>{patient.name}</span>
                    </span>
                  </td>
                  <td>{patient.completed}</td>
                  <td>{when(patient.lastVisit)}</td>
                  <td>{when(patient.nextVisit)}</td>
                  <td>
                    <Link className="btn mini alt" href={`/patients/${patient.id}`}>
                      History
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
