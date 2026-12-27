import Link from "next/link";
import type { AppointmentStatus } from "@/db/schema";
import type { CopyKey } from "@/i18n/app";
import type { doctorAppointments } from "@/lib/server/appointments";
import { formatInClinicTime } from "@/lib/time";

export const STATUS: Record<AppointmentStatus, { key: CopyKey; tag: string }> = {
  confirmed: { key: "statusConfirmed", tag: "tag" },
  completed: { key: "statusCompleted", tag: "tag" },
  cancelled: { key: "statusCancelled", tag: "tag off" },
  missed: { key: "statusMissed", tag: "tag pending" },
};

/** One row per appointment, for the doctor it belongs to. */
export default function VisitTable({
  rows,
}: {
  rows: Awaited<ReturnType<typeof doctorAppointments>>;
}) {
  return (
    <div className="panel scroll">
      <table>
        <thead>
          <tr>
            <th>Time (PKT)</th>
            <th>Patient</th>
            <th>Status</th>
            <th>Report</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{formatInClinicTime(row.startsAt.toISOString())}</td>
              <td>{row.patientName}</td>
              <td>
                <span className={STATUS[row.status].tag}>{row.status}</span>
              </td>
              <td>
                {row.redFlag && <span className="tag pending">Warning flag</span>}{" "}
                {row.awaitsPayment
                  ? "Awaiting payment"
                  : row.hasReport
                    ? row.reviewed
                      ? "Reviewed"
                      : "Not yet reviewed"
                    : "None"}
              </td>
              <td>
                {row.status !== "cancelled" && (
                  <Link className="btn mini alt" href={`/appointments/${row.id}`}>
                    Open
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
