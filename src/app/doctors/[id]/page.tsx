import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import BookVisit from "@/components/BookVisit";
import { nextSlotLabel } from "@/components/DoctorCard";
import Icon from "@/components/Icon";
import { specialtyLabel, translator } from "@/i18n/app";
import { demoPhotos } from "@/lib/server/demo-photos";
import { getDoctor } from "@/lib/server/doctors";
import { getLocale } from "@/lib/server/locale";

export const dynamic = "force-dynamic";

export default async function DoctorProfile({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const doctor = await getDoctor((await params).id);
  if (!doctor) notFound();
  const photos = await demoPhotos([doctor.id]);
  const locale = await getLocale();
  const t = translator(locale);

  return (
    <div className="wrap page medium">
      <h1>{t("doctorProfile")}</h1>
      <div className="panel stack">
        <div className="person">
          <Avatar name={doctor.name} photo={photos[doctor.id]} />
          <span>
            <h2>
              {doctor.name} <Icon name="verified" />
            </h2>
            <span className="muted">
              {specialtyLabel(doctor.specialty, locale)} · {doctor.city}
            </span>
          </span>
        </div>
        <span className="tag">
          <Icon name="shield" />
          {t("verified")}
        </span>
        <dl className="twocol">
          <div>
            <dt>{t("qualifications")}</dt>
            <dd>{doctor.qualifications}</dd>
          </div>
          <div>
            <dt>{t("experience")}</dt>
            <dd>
              {doctor.yearsExperience} {t("yearsExperience")}
            </dd>
          </div>
          <div>
            <dt>{t("languagesSpoken")}</dt>
            <dd>{doctor.languages}</dd>
          </div>
          <div>
            <dt>{t("registrationNumber")}</dt>
            <dd>{doctor.registrationNumber}</dd>
          </div>
        </dl>
        <p className="quiet row">
          <Icon name="video" />
          {nextSlotLabel(doctor.nextSlot, locale)} · {t("pakistanTime")}
        </p>
        {doctor.nextSlot && (
          <BookVisit doctorId={doctor.id} doctorName={doctor.name} locale={locale} />
        )}
      </div>
    </div>
  );
}
