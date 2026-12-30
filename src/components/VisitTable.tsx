import Link from "next/link";
import type { AppointmentStatus } from "@/db/schema";
import type { CopyKey } from "@/i18n/app";
import type { doctorAppointments } from "@/lib/server/appointments";
import { demoPhotos } from "@/lib/server/demo-photos";
import { formatInClinicTime } from "@/lib/time";
import Avatar from "./Avatar";

export const STATUS: Record<AppointmentStatus, { key: CopyKey; tag: string }> = {
  confirmed: { key: "statusConfirmed", tag: "tag" },
  completed: { key: "statusCompleted", tag: "tag" },
  cancelled: { key: "statusCancelled", tag: "tag off" },
  missed: { key: "statusMissed", tag: "tag pending" },
};

/** One row per appointment, for the doctor it belongs to. */
export default async function VisitTable({
  rows,
}: {
  rows: Awaited<ReturnType<typeof doctorAppointments>>;
}) {
  const photos = await demoPhotos(rows.map((row) => row.patientId));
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
              <td>
                <span className="person">
                  <Avatar name={row.patientName} photo={photos[row.patientId]} />
                  <span>{row.patientName}</span>
                </span>
              </td>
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
                {/* A cancelled or missed visit opens nothing, so there is nothing to open. */}
                {row.status !== "cancelled" && row.status !== "missed" && (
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
