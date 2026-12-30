import Link from "next/link";
import { specialtyLabel, translator } from "@/i18n/app";
import type { DoctorCard as Doctor } from "@/lib/server/doctors";
import { addClinicDays, clinicClock, clinicDayKey, formatClinicDay } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import Avatar from "./Avatar";
import BookVisit from "./BookVisit";
import Icon from "./Icon";

export function nextSlotLabel(at: Date | null, locale: Locale): string {
  const t = translator(locale);
  if (!at) return t("noOpenTimes");
  const day = clinicDayKey(at);
  const today = clinicDayKey(new Date());
  const name =
    day === today
      ? t("today")
      : day === addClinicDays(today, 1)
        ? t("tomorrow")
        : formatClinicDay(day, locale, {
            weekday: "short",
            day: "numeric",
            month: "short",
          });
  return `${name}, ${clinicClock(at, locale)}`;
}

export default function DoctorCard({
  doctor,
  photo,
  locale,
}: {
  doctor: Doctor;
  photo?: string;
  locale: Locale;
}) {
  const t = translator(locale);
  const href = `/doctors/${doctor.id}`;
  return (
    <article className="card">
      <Link className="cardlink" href={href}>
        <Avatar name={doctor.name} photo={photo} />
        <span>
          <strong className="name">
            {doctor.name}
            <Icon name="verified" />
          </strong>
          <span className="muted small">
            {specialtyLabel(doctor.specialty, locale)} · {doctor.city}
          </span>
        </span>
      </Link>
      <div className="small">
        {doctor.yearsExperience} {t("yearsExperience")}
      </div>
      <hr className="line" />
      <div className="row teal small">
        <Icon name="video" />
        {nextSlotLabel(doctor.nextSlot, locale)}
      </div>
      <div className="tools">
        <Link className="btn outline" href={href}>
          {t("viewProfile")}
        </Link>
        {doctor.nextSlot && (
          <BookVisit doctorId={doctor.id} doctorName={doctor.name} locale={locale} />
        )}
      </div>
    </article>
  );
}
