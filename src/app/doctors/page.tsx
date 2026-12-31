import DoctorCard from "@/components/DoctorCard";
import Icon from "@/components/Icon";
import Link from "@/components/Link";
import { CITIES, SPECIALTIES, translator } from "@/i18n/app";
import { demoPhotos } from "@/lib/server/demo-photos";
import { listDoctors } from "@/lib/server/doctors";
import { getLocale } from "@/lib/server/locale";
import { queryText } from "@/lib/server/page";

export const dynamic = "force-dynamic";

type Query = Record<"q" | "city" | "specialty" | "gender", string | string[] | undefined>;

export default async function Doctors({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  // The same name twice in the address gives a list, which no filter can use.
  const query = await searchParams;
  const q = queryText(query.q);
  const city = queryText(query.city);
  const specialty = queryText(query.specialty);
  const gender = queryText(query.gender);
  const locale = await getLocale();
  const t = translator(locale);
  const doctors = await listDoctors({ q, city, specialty, gender });
  const photos = await demoPhotos(doctors.map((doctor) => doctor.id));

  return (
    <div className="wrap page">
      <h1>{t("navDoctors")}</h1>
      <p className="muted">{t("directoryLead")}</p>
      <form className="row filters tools" action="/doctors">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
        />
        <select
          name="specialty"
          defaultValue={specialty}
          aria-label={t("allSpecialties")}
        >
          <option value="">{t("allSpecialties")}</option>
          {SPECIALTIES.map((entry) => (
            <option key={entry.value} value={entry.value}>
              {entry.label[locale]}
            </option>
          ))}
        </select>
        <select name="city" defaultValue={city} aria-label={t("allCities")}>
          <option value="">{t("allCities")}</option>
          {CITIES.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
        <select name="gender" defaultValue={gender} aria-label={t("allGenders")}>
          <option value="">{t("allGenders")}</option>
          <option value="female">{t("femaleDoctors")}</option>
          <option value="male">{t("maleDoctors")}</option>
        </select>
        <button type="submit" className="btn">
          <Icon name="search" />
          {t("search")}
        </button>
      </form>
      {doctors.length === 0 ? (
        <div className="empty">
          <h3>{t("noDoctors")}</h3>
          <Link className="btn alt" href="/doctors">
            {t("showAllDoctors")}
          </Link>
        </div>
      ) : (
        <div className="cards">
          {doctors.map((doctor) => (
            <DoctorCard
              key={doctor.id}
              doctor={doctor}
              photo={photos[doctor.id]}
              locale={locale}
            />
          ))}
        </div>
      )}
    </div>
  );
}
