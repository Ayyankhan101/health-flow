import ActionButton from "@/components/ActionButton";
import { adminAppointments } from "@/lib/server/appointments";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AdminAppointments() {
  await requirePage("admin");
  const rows = await adminAppointments();

  return (
    <div className="wrap page" dir="ltr">
      <h1>Appointments</h1>
      <p className="muted">Times and names only. Clinical content is never shown here.</p>
      <div className="panel scroll">
        <table>
          <thead>
            <tr>
              <th>Time (PKT)</th>
              <th>Patient</th>
              <th>Doctor</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{formatInClinicTime(row.startsAt.toISOString())}</td>
                <td>{row.patientName}</td>
                <td>{row.doctorName}</td>
                <td>{row.status}</td>
                <td>
                  {row.status === "confirmed" && (
                    <ActionButton
                      url={`/api/appointments/${row.id}/cancel`}
                      ask="Cancel this visit?"
                      className="btn mini danger"
                    >
                      Cancel
                    </ActionButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
