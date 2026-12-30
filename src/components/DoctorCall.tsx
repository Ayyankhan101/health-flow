import Link from "next/link";
import { visitOptions } from "@/lib/server/appointments";
import { formatInClinicTime } from "@/lib/time";
import Icon from "./Icon";
import RefreshAt from "./RefreshAt";

/**
 * What a doctor's page offers for the call of a confirmed visit: the way in, the
 * reason there is none yet, or the time it opens. Staff pages are English only.
 */
export default function DoctorCall({
  visit,
  unreviewed,
  now = new Date(),
}: {
  visit: { id: string; status: "confirmed"; startsAt: Date; durationMinutes: number };
  /** The patient's answers have not been marked as reviewed. */
  unreviewed: boolean;
  now?: Date;
}) {
  const { canJoin, opensAt } = visitOptions(visit, true, now);
  if (opensAt) {
    return (
      <>
        <span className="quiet">
          The call opens at {formatInClinicTime(opensAt.toISOString())} (PKT).
        </span>
        <RefreshAt at={opensAt.toISOString()} />
      </>
    );
  }
  if (!canJoin) return null;
  if (unreviewed)
    return <span className="quiet">Review the report to open the call.</span>;
  return (
    <Link className="btn" href={`/appointments/${visit.id}/call`}>
      <Icon name="video" />
      Join the call
    </Link>
  );
}
