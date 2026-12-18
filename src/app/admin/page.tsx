import Link from "next/link";
import { activityCounts } from "@/lib/server/admin";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function Overview() {
  await requirePage("admin");
  const counts = await activityCounts();
  const cards: [string, number, string][] = [
    ["Doctors waiting for verification", counts.pendingDoctors, "/admin/doctors"],
    ["Approved doctors", counts.approvedDoctors, "/admin/doctors"],
    ["Patients", counts.patients, "/admin/patients"],
    ["Confirmed visits", counts.confirmed, "/admin/appointments"],
    ["Completed visits", counts.completed, "/admin/appointments"],
    ["Cancelled visits", counts.cancelled, "/admin/appointments"],
    ["Missed visits", counts.missed, "/admin/appointments"],
  ];

  return (
    <div className="wrap page" dir="ltr">
      <h1>Overview</h1>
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
