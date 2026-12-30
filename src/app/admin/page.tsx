import Link from "@/components/Link";
import { activityCounts } from "@/lib/server/admin";
import { requirePage } from "@/lib/server/session";
import { clinicDayKey } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function Overview() {
  await requirePage("admin", "/admin");
  const now = new Date();
  const counts = await activityCounts(now);
  const cards: [string, number, string][] = [
    [
      "Doctors waiting for verification",
      counts.pendingDoctors,
      "/admin/doctors?status=pending",
    ],
    ["Approved doctors", counts.approvedDoctors, "/admin/doctors?status=approved"],
    ["Patients", counts.patients, "/admin/patients"],
    [
      "Deactivated patients",
      counts.deactivatedPatients,
      "/admin/patients?account=deactivated",
    ],
    ["Appointments today", counts.today, `/admin/appointments?day=${clinicDayKey(now)}`],
    ["Confirmed", counts.confirmed, "/admin/appointments?status=confirmed"],
    ["Completed", counts.completed, "/admin/appointments?status=completed"],
    ["Cancelled", counts.cancelled, "/admin/appointments?status=cancelled"],
    ["Missed", counts.missed, "/admin/appointments?status=missed"],
  ];

  return (
    <div className="wrap page" dir="ltr">
      <h1>Overview</h1>
      <p className="muted">
        Accounts and appointment times. Clinical content is never shown to an
        administrator.
      </p>
      <div className="stats">
        {cards.map(([label, value, href]) => (
          <Link key={label} className="panel" href={href}>
            <strong>{value}</strong>
            <span className="muted">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
