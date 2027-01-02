import { translator, type Audience } from "@/i18n/app";
import { formatClinicDay } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";

/** Who the health record is about: the few facts that are true of every visit in it. */
export default function PersonFacts({
  name,
  dateOfBirth,
  knownConditions,
  locale,
  audience = "patient",
}: {
  /** Left out where the page already has it as its title. */
  name?: string;
  dateOfBirth: string | null;
  /** Null when this reader may not see them now, which is not the same as empty. */
  knownConditions: string | null;
  locale: Locale;
  audience?: Audience;
}) {
  const t = translator(locale);
  const doctor = audience === "doctor";
  const nothing = doctor ? "Not given" : t("conditionsNone");
  const born =
    dateOfBirth &&
    formatClinicDay(dateOfBirth, locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  return (
    <dl className="person-facts">
      {name && (
        <div>
          <dt>{t("fullName")}</dt>
          <dd dir="auto">{name}</dd>
        </div>
      )}
      {(born || doctor) && (
        <div>
          <dt>{t("dateOfBirth")}</dt>
          <dd>{born || "Not given"}</dd>
        </div>
      )}
      <div className="wide">
        <dt>{doctor ? "Known conditions" : t("wholeRecordConditions")}</dt>
        {knownConditions ? (
          <>
            <dd dir="auto">{knownConditions}</dd>
            <dd className="muted small">
              {doctor ? "As the patient wrote them." : t("conditionsYours")}
            </dd>
          </>
        ) : (
          <dd className="muted">
            {doctor && knownConditions === null
              ? "Shown only until the appointment ends."
              : nothing}
          </dd>
        )}
      </div>
    </dl>
  );
}
