import Link from "next/link";
import type { AppointmentStatus } from "@/db/schema";
import { specialtyLabel, translator, type CopyKey } from "@/i18n/app";
import type { RecordAppointment as Entry } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";

export const STATUS: Record<AppointmentStatus, { key: CopyKey; tag: string }> = {
  confirmed: { key: "statusConfirmed", tag: "tag" },
  completed: { key: "statusCompleted", tag: "tag" },
  cancelled: { key: "statusCancelled", tag: "tag off" },
  missed: { key: "statusMissed", tag: "tag pending" },
};

/** An appointment that is not finished: booked, cancelled or missed. */
export default function RecordAppointment({
  entry,
  locale,
}: {
  entry: Entry;
  locale: Locale;
}) {
  const t = translator(locale);
  return (
    <article className="panel stack">
      <div className="spread">
        <div>
          <h2>{entry.doctorName}</h2>
          <p className="muted">
            {specialtyLabel(entry.specialty, locale)} ·{" "}
            {formatInClinicTime(entry.startsAt.toISOString(), locale)}
          </p>
        </div>
        <span className={STATUS[entry.status].tag}>{t(STATUS[entry.status].key)}</span>
      </div>
      {entry.hasReport && entry.status === "confirmed" && (
        <span className={entry.reviewed ? "tag" : "tag pending"}>
          {entry.reviewed ? t("reviewed") : t("notReviewed")}
        </span>
      )}
      {entry.status === "confirmed" && (
        <Link className="more noprint" href="/appointments">
          {t("navAppointments")}
        </Link>
      )}
    </article>
  );
}
