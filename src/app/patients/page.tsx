import Link from "next/link";
import { doctorPatients } from "@/lib/server/dashboard";
import { orNotFound } from "@/lib/server/page";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

const when = (time: Date | null) => (time ? formatInClinicTime(time.toISOString()) : "—");

/** The people who booked this doctor, and nobody else's patients. */
export default async function MyPatients({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const user = await requirePage("doctor");
  const { q } = await searchParams;
  const needle = typeof q === "string" ? q.trim() : "";
  const patients = (await orNotFound(doctorPatients(user.id))).filter((patient) =>
    patient.name.toLowerCase().includes(needle.toLowerCase()),
  );

  return (
    <div className="wrap page" dir="ltr">
      <h1>My patients</h1>
      <p className="muted">People with an appointment with you, coming or completed.</p>
      <form className="row filters tools" action="/patients">
        <input
          type="search"
          name="q"
          defaultValue={needle}
          placeholder="Name"
          aria-label="Name"
        />
        <button type="submit" className="btn">
          Search
        </button>
        <Link className="more" href="/patients">
          Clear
        </Link>
      </form>
      {patients.length === 0 ? (
        <div className="empty">
          {needle ? "No patient matches." : "Nobody has booked you yet."}
        </div>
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
                  <td>{patient.name}</td>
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
