import Link from "next/link";
import { redirect } from "next/navigation";
import { specialtyLabel, translator } from "@/i18n/app";
import { getLocale } from "@/lib/server/locale";
import { orNotFound } from "@/lib/server/page";
import { patientVisit, type VisitStep } from "@/lib/server/visit";
import { formatInClinicTime } from "@/lib/time";
import Avatar from "./Avatar";
import Icon from "./Icon";
import PayButton from "./PayButton";

const STEPS: VisitStep[] = ["describe", "pay", "sent"];

/**
 * The patient's side of one visit, after booking: describe the symptoms, check the
 * three-block draft, pay, and the doctor receives it.
 */
export default async function PatientVisitPage({
  patientId,
  id,
}: {
  patientId: string;
  id: string;
}) {
  const locale = await getLocale();
  const t = translator(locale);
  const visit = await orNotFound(patientVisit(patientId, id));
  // Nothing to pay: the appointments list already has every step of the visit.
  if (!visit.hasFee) redirect("/appointments");
  const reached = STEPS.indexOf(visit.step);
  const labels = [t("stepDescribe"), t("stepPay"), t("stepSent")];
  const open = visit.status === "confirmed";

  return (
    <div className="wrap page medium">
      <h1>{t("visitTitle")}</h1>
      <div className="panel stack">
        <div className="person">
          <Avatar name={visit.doctorName} />
          <span>
            <h2>{visit.doctorName}</h2>
            <span className="muted">{specialtyLabel(visit.specialty, locale)}</span>
          </span>
        </div>
        <p className="row">
          <Icon name="calendar" />
          {formatInClinicTime(visit.startsAt.toISOString(), locale)} · {t("pakistanTime")}
        </p>
        <ol className="stack">
          <li>
            <span className="tag">✓ {t("stepBooked")}</span>
          </li>
          {labels.map((label, index) => (
            <li key={label}>
              <span className={index < reached ? "tag" : index === reached ? "tag pending" : "tag off"}>
                {index < reached || (index === reached && visit.step === "sent") ? "✓ " : ""}
                {label}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {open && visit.step === "describe" && (
        <div className="panel stack">
          <h2>{t("stepDescribe")}</h2>
          <p className="muted">{t("intakeLead")}</p>
          <Link className="btn" href={`/intake?appointment=${visit.id}`}>
            {t("startDescribing")}
          </Link>
          {visit.submissionId && (
            <Link className="btn outline" href={`/report/${visit.submissionId}?appointment=${visit.id}`}>
              {t("openDraft")}
            </Link>
          )}
        </div>
      )}

      {open && visit.step === "pay" && visit.submissionId && (
        <div className="panel stack">
          <h2>{t("stepReview")}</h2>
          <Link className="btn outline" href={`/report/${visit.submissionId}?appointment=${visit.id}`}>
            {t("openDraft")}
          </Link>
          <h2>{t("stepPay")}</h2>
          <p className="muted">{t("payFirst")}</p>
          <p>
            {t("payFee")}:{" "}
            <strong dir="ltr">
              {visit.fee.currency} {(visit.fee.amountMinor / 100).toLocaleString("en")}
            </strong>
          </p>
          <PayButton appointmentId={visit.id} locale={locale} />
        </div>
      )}

      {visit.step === "sent" && (
        <div className="panel stack">
          <p className="success" role="status">
            {t("paidDone")}
          </p>
          {visit.submissionId && (
            <Link className="btn outline" href={`/report/${visit.submissionId}?appointment=${visit.id}`}>
              {t("openDraft")}
            </Link>
          )}
          {open && (
            <Link className="btn" href={`/appointments/${visit.id}/call`}>
              <Icon name="video" />
              {t("join")}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
