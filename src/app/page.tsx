import { redirect } from "next/navigation";
import DoctorCard from "@/components/DoctorCard";
import Icon from "@/components/Icon";
import Link from "@/components/Link";
import { CITIES, SPECIALTIES, translator, type CopyKey } from "@/i18n/app";
import { demoPhotos } from "@/lib/server/demo-photos";
import { listDoctors } from "@/lib/server/doctors";
import { getLocale } from "@/lib/server/locale";
import { currentUser } from "@/lib/server/session";
import { homePathFor } from "@/packages/tenancy";

export const dynamic = "force-dynamic";

const PLUS =
  "M14 3Q14 0 17 0H23Q26 0 26 3V14H37Q40 14 40 17V23Q40 26 37 26H26V37Q26 40 23 40H17Q14 40 14 37V26H3Q0 26 0 23V17Q0 14 3 14H14Z";

const SERVICES: {
  href: string;
  image: string;
  title: CopyKey;
  lead: CopyKey;
  action: CopyKey;
}[] = [
  {
    href: "/doctors",
    image: "/img/service-video.webp",
    title: "serviceVideo",
    lead: "serviceVideoLead",
    action: "serviceVideoAction",
  },
  {
    href: "/intake",
    image: "/img/service-intake.webp",
    title: "serviceIntake",
    lead: "serviceIntakeLead",
    action: "serviceIntakeAction",
  },
  {
    href: "/records",
    image: "/img/service-records.webp",
    title: "navRecords",
    lead: "serviceRecordsLead",
    action: "serviceRecordsAction",
  },
];

export default async function Home() {
  const user = await currentUser();
  if (user && user.role !== "patient") redirect(homePathFor(user.role));
  const locale = await getLocale();
  const t = translator(locale);
  const doctors = (await listDoctors({})).filter((doctor) => doctor.nextSlot).slice(0, 3);
  const photos = await demoPhotos(doctors.map((doctor) => doctor.id));

  return (
    <>
      <section className="hero">
        <div className="art" aria-hidden="true">
          <div className="artwork">
            <div className="orb" />
            <svg className="pulse" viewBox="0 0 800 200">
              <path
                fill="none"
                stroke="white"
                strokeWidth="3"
                d="M0 110h108l17-26 16 26h25l21-80 24 123 15-43h396l14-31 20 35 18-79 23 121 16-47h87"
              />
            </svg>
            {[1, 2, 3, 4].map((n) => (
              <svg
                key={n}
                className={`plus p${n}`}
                viewBox="0 0 40 40"
                fill="currentColor"
              >
                <path d={PLUS} />
              </svg>
            ))}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="model"
              src="/img/hero.webp"
              srcSet="/img/hero-560.webp 560w, /img/hero.webp 880w"
              sizes="(max-width: 640px) 180px, 343px"
              fetchPriority="high"
              alt=""
            />
            <div className="proof">
              <span className="shield">
                <Icon name="shield" />
              </span>
              {t("verifiedDoctors")}
            </div>
          </div>
        </div>
        <div className="wrap hero-in">
          <div className="intro">
            <h1>
              {t("heroTitle")}
              <br />
              <span>{t("heroAccent")}</span>
            </h1>
            <p>{t("heroLead")}</p>
            <form className="searchbox" action="/doctors">
              <label className="citybtn">
                <Icon name="pin" />
                <select name="city" aria-label={t("allCities")} defaultValue="">
                  <option value="">{t("allCities")}</option>
                  {CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </label>
              <div className="find">
                <Icon name="search" />
                <input
                  type="search"
                  name="q"
                  placeholder={t("searchPlaceholder")}
                  aria-label={t("searchPlaceholder")}
                />
              </div>
              <button type="submit" className="btn" aria-label={t("search")}>
                <span className="searchword">{t("search")}</span>
                <Icon name="search" className="searchicon" />
              </button>
            </form>
            <div className="popular">
              <b>{t("popular")}</b>
              {SPECIALTIES.slice(1, 5).map((entry) => (
                <Link
                  key={entry.value}
                  href={`/doctors?specialty=${encodeURIComponent(entry.value)}`}
                >
                  {entry.short[locale]}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="wrap">
        <section className="services">
          {SERVICES.map((service) => (
            <Link key={service.href} className="service" href={service.href}>
              <h3>{t(service.title)}</h3>
              <p>{t(service.lead)}</p>
              <span className="call">
                {t(service.action)}
                <Icon name="right" className="right" />
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={service.image} alt="" loading="lazy" />
            </Link>
          ))}
        </section>

        <section className="section">
          <div className="section-top">
            <h2>{t("browseSpecialty")}</h2>
            <Link className="more" href="/doctors">
              {t("viewAll")}
              <Icon name="right" className="right" />
            </Link>
          </div>
          <div className="specialties">
            {SPECIALTIES.map((entry) => (
              <Link
                key={entry.value}
                className="specialty"
                href={`/doctors?specialty=${encodeURIComponent(entry.value)}`}
              >
                <span
                  className="specpic"
                  style={{ "--tint": entry.tint } as React.CSSProperties}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={entry.image} alt="" loading="lazy" />
                </span>
                <span className="spec-long">{entry.label[locale]}</span>
                <span className="spec-short">{entry.short[locale]}</span>
              </Link>
            ))}
          </div>
        </section>

        {doctors.length > 0 && (
          <section className="section">
            <div className="section-top">
              <h2>{t("doctorsOnline")}</h2>
              <Link className="more" href="/doctors">
                {t("viewAll")}
                <Icon name="right" className="right" />
              </Link>
            </div>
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
          </section>
        )}
      </div>
    </>
  );
}
