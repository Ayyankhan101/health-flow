import { redirect } from "next/navigation";
import { errorText, specialtyLabel, translator } from "@/i18n/app";
import { payByText } from "@/lib/pay-by";
import { demoPhotos } from "@/lib/server/demo-photos";
import { getLocale } from "@/lib/server/locale";
import { orNotFound } from "@/lib/server/page";
import { patientVisit } from "@/lib/server/visit";
import { formatInClinicTime } from "@/lib/time";
import Avatar from "./Avatar";
import CallLater from "./CallLater";
import HowKept from "./HowKept";
import Icon from "./Icon";
import Link from "./Link";
import PayButton from "./PayButton";
import { STATUS } from "./RecordAppointment";
import RefreshAt from "./RefreshAt";

/**
 * The patient's side of a visit that has a fee: describe the symptoms and pay, in
 * either order. The doctor receives the report once both are done. With the symptoms
 * described, paying is the only step left, so it gets the page; after it, only waiting
 * for the appointment is left.
 */
export default async function PatientVisitPage({
  patientId,
  id,
  justSent,
}: {
  patientId: string;
  id: string;
  /** The patient comes from sending their answers. */
  justSent: boolean;
}) {
  const locale = await getLocale();
  const t = translator(locale);
  const visit = await orNotFound(patientVisit(patientId, id));
  // Nothing to pay: the appointments list already has every step of the visit.
  if (!visit.hasFee) redirect(justSent ? `/appointments?sent=${id}` : "/appointments");
  const photos = await demoPhotos([visit.doctorId]);
  const described = visit.submissionId !== null;
  const paid = !visit.awaitsPayment;
  const steps = [
    { label: t("stepBooked"), done: true },
    { label: t("stepDescribe"), done: described },
    { label: t("stepPay"), done: paid },
    { label: t("stepSent"), done: described && paid },
  ];
  const open = visit.status === "confirmed";
  const ahead = visit.canJoin || visit.opensAt !== null;
  const keep = payByText(visit, locale);

  const appointment = (
    <>
      <div className="person">
        <Avatar name={visit.doctorName} photo={photos[visit.doctorId]} />
        <span>
          <h2>{visit.doctorName}</h2>
          <span className="muted">{specialtyLabel(visit.specialty, locale)}</span>
        </span>
      </div>
      <p className="row">
        <Icon name="calendar" />
        {formatInClinicTime(visit.startsAt.toISOString(), locale)} · {t("pakistanTime")}
      </p>
    </>
  );
  const pay = (
    <>
      <p className="muted">{t("payFirst")}</p>
      {keep && <p className={visit.lapsed ? "warn" : "quiet"}>{keep}</p>}
      {visit.payBy && <RefreshAt at={visit.payBy.toISOString()} />}
      <p className="fee">
        {t("payFee")}
        <strong dir="ltr">
          {visit.fee.currency} {(visit.fee.amountMinor / 100).toLocaleString("en")}
        </strong>
      </p>
      <PayButton appointmentId={visit.id} locale={locale} />
    </>
  );
  const call = (
    <>
      {visit.canJoin && (
        <Link className="btn" href={`/appointments/${visit.id}/call`}>
          <Icon name="video" />
          {t("join")}
        </Link>
      )}
      {visit.opensAt && (
        <>
          <CallLater join={t("join")}>
            {t("callOpensAt").replace(
              "{time}",
              formatInClinicTime(visit.opensAt.toISOString(), locale),
            )}
          </CallLater>
          <RefreshAt at={visit.opensAt.toISOString()} />
        </>
      )}
    </>
  );

  if (described && ahead && visit.canPay) {
    return (
      <div className="wrap page medium">
        <h1 tabIndex={-1}>{t("payTitle")}</h1>
        <div className="panel stack">
          {appointment}
          {pay}
        </div>
      </div>
    );
  }

  if (described && ahead && paid) {
    return (
      <div className="wrap page medium">
        <div className="done">
          <span className="done-mark">
            <Icon name="check" />
          </span>
          <h1 tabIndex={-1}>{t("processDone")}</h1>
          <p>{t("paidDone")}</p>
        </div>
        <div className="panel stack">
          {visit.opensAt && <h2>{t("waitForVisit")}</h2>}
          {appointment}
          {call}
          <Link className="btn outline" href="/records#files">
            <Icon name="file" />
            {t("filesLink")}
          </Link>
          <Link className="btn outline" href="/appointments">
            {t("navAppointments")}
          </Link>
          <HowKept locale={locale} />
        </div>
      </div>
    );
  }

  return (
    <div className="wrap page medium">
      <h1 tabIndex={-1}>{t("visitTitle")}</h1>
      <div className="panel stack">
        {appointment}
        {!open && (
          <p>
            <span className={STATUS[visit.status].tag}>
              {t(STATUS[visit.status].key)}
            </span>
          </p>
        )}
        <ol className="stack">
          {steps.map((step) => (
            <li key={step.label}>
              <span className={step.done ? "tag" : "tag pending"}>
                {step.done ? "✓ " : ""}
                {step.label}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {visit.canAddReport && (
        <div className="panel stack">
          <h2>{t("stepDescribe")}</h2>
          <p className="muted">{t("intakeLead")}</p>
          <Link className="btn" href={`/intake?appointment=${visit.id}`}>
            {t("startDescribing")}
          </Link>
        </div>
      )}

      {described && (
        <div className="panel stack">
          <h2>{t("stepReview")}</h2>
          <Link
            className="btn outline"
            href={`/report/${visit.submissionId}?appointment=${visit.id}`}
          >
            {t("openDraft")}
          </Link>
        </div>
      )}

      {visit.canPay && (
        <div className="panel stack" id="pay">
          <h2>{t("stepPay")}</h2>
          {pay}
        </div>
      )}

      {open && !paid && !visit.canPay && (
        <p className="quiet">{errorText(locale, "call_over")}</p>
      )}

      {paid && (
        <div className="panel stack">
          <p className="success" role="status">
            {t(described ? "paidDone" : "err_already_paid")}
          </p>
          {call}
        </div>
      )}
    </div>
  );
}
