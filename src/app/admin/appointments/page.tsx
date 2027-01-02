import ActionButton from "@/components/ActionButton";
import AdminFilters, { oneOf } from "@/components/AdminFilters";
import ListLimit from "@/components/ListLimit";
import { adminAppointments } from "@/lib/server/appointments";
import { requirePage } from "@/lib/server/session";
import { clinicDay, formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

const STATUSES = ["confirmed", "not closed", "completed", "cancelled", "missed"] as const;

export default async function AdminAppointments({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; day?: string | string[] }>;
}) {
  await requirePage("admin", "/admin/appointments");
  const query = await searchParams;
  const status = oneOf(query.status, STATUSES);
  const day = clinicDay(query.day);
  const rows = await adminAppointments({ status, day });

  return (
    <div className="wrap page" dir="ltr">
      <h1>Appointments</h1>
      <p className="muted">Times and names only. Clinical content is never shown here.</p>
      <AdminFilters
        action="/admin/appointments"
        day={{ value: day }}
        choice={{
          name: "status",
          label: "Status",
          all: "Every status",
          options: STATUSES,
          value: status,
        }}
      />
      {rows.length === 0 && <div className="empty">No appointments match.</div>}
      <div className="panel scroll" hidden={rows.length === 0}>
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
                  {row.canCancel && (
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
      <ListLimit count={rows.length} />
    </div>
  );
}
