import type { ReactNode } from "react";
import type { AppointmentStatus } from "@/db/schema";
import { specialtyLabel, translator, type CopyKey } from "@/i18n/app";
import type { RecordAppointment as Entry } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import Link from "./Link";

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
  heading: Heading = "h3",
  children,
}: {
  entry: Entry;
  locale: Locale;
  heading?: "h3" | "h4";
  /** The answers this appointment holds. They say themselves whether a doctor saw them. */
  children?: ReactNode;
}) {
  const t = translator(locale);
  const booked = entry.status === "confirmed";
  return (
    <article className={booked ? "booked-row" : "entry-row"}>
      <div className="spread">
        <div>
          <span className="when">
            {formatInClinicTime(entry.startsAt.toISOString(), locale)}
          </span>
          <Heading>{entry.doctorName}</Heading>
          <p className="muted">{specialtyLabel(entry.specialty, locale)}</p>
        </div>
        <span className={STATUS[entry.status].tag}>{t(STATUS[entry.status].key)}</span>
      </div>
      {!children && entry.hasReport && booked && (
        <span className={entry.reviewed ? "tag" : "tag pending"}>
          {entry.reviewed ? t("reviewed") : t("notReviewed")}
        </span>
      )}
      {children}
      {booked && (
        <Link className="more noprint" href="/appointments">
          {t("navAppointments")}
        </Link>
      )}
    </article>
  );
}
