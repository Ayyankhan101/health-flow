import { redirect } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import Avatar from "@/components/Avatar";
import BookVisit from "@/components/BookVisit";
import CallLater from "@/components/CallLater";
import Icon from "@/components/Icon";
import Link from "@/components/Link";
import ListLimit from "@/components/ListLimit";
import RefreshAt from "@/components/RefreshAt";
import VisitTable, { STATUS } from "@/components/VisitTable";
import type { AppointmentStatus } from "@/db/schema";
import { errorText, specialtyLabel, translator } from "@/i18n/app";
import { doctorAppointments, patientAppointments } from "@/lib/server/appointments";
import { payByText } from "@/lib/pay-by";
import { demoPhotos } from "@/lib/server/demo-photos";
import { getOwnDoctorProfile } from "@/lib/server/doctors";
import { getLocale } from "@/lib/server/locale";
import { requirePage } from "@/lib/server/session";
import { clinicDay, formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

type Query = {
  status?: string | string[];
  day?: string | string[];
  /** The visit that a patient has just sent their answers to. */
  sent?: string | string[];
};

export default async function Appointments({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const user = await requirePage("patient", "doctor", "admin", "/appointments");
  if (user.role === "admin") redirect("/admin/appointments");
  const query = await searchParams;
  if (user.role === "doctor") return <DoctorList doctorId={user.id} query={query} />;
  return <PatientList patientId={user.id} locale={await getLocale()} sent={query.sent} />;
}

async function PatientList({
  patientId,
  locale,
  sent,
}: {
  patientId: string;
  locale: Locale;
  sent: Query["sent"];
}) {
  const t = translator(locale);
  const rows = await patientAppointments(patientId);
  // Said only while it is true, whatever the address says.
  const sentTo = rows.find(
    (row) =>
      row.id === sent &&
      row.submissionId &&
      row.status === "confirmed" &&
      !row.awaitsPayment,
  );
  const photos = await demoPhotos(rows.map((row) => row.doctorId));

  // One timer, for the call that opens first: the page loads again then.
  const nextOpening = rows
    .flatMap((row) => (row.opensAt ? [row.opensAt] : []))
    .sort((a, b) => a.getTime() - b.getTime())[0];

  return (
    <div className="wrap page medium">
      <h1>{t("navAppointments")}</h1>
      {nextOpening && <RefreshAt at={nextOpening.toISOString()} />}
      {sentTo && (
        <p className="success" role="status">
          {t("answersSentTo").replace("{doctor}", sentTo.doctorName)}
        </p>
      )}
      <div className="stack">
        {rows.length === 0 && (
          <div className="empty">
            <h3>{t("noAppointments")}</h3>
            <Link className="btn" href="/doctors">
              {t("navDoctors")}
            </Link>
          </div>
        )}
        {rows.map((row) => (
          <article key={row.id} className="panel stack">
            <div className="spread">
              <div className="person">
                <Avatar name={row.doctorName} photo={photos[row.doctorId]} />
                <span>
                  <h3>{row.doctorName}</h3>
                  <span className="muted">{specialtyLabel(row.specialty, locale)}</span>
                </span>
              </div>
              <span className="row">
                {row.paid && <span className="tag">{t("paid")}</span>}
                <span className={STATUS[row.status].tag}>
                  {t(STATUS[row.status].key)}
                </span>
              </span>
            </div>
            <p className="row">
              <Icon name="calendar" />
              {formatInClinicTime(row.startsAt.toISOString(), locale)} ·{" "}
              {t("pakistanTime")}
            </p>
            {row.submissionId &&
              (row.status === "confirmed" || row.status === "completed") && (
                <div className="row tools">
                  {/* A doctor gets the answers of a visit with a fee once it is paid. */}
                  <span className={row.awaitsPayment ? "tag pending" : "tag"}>
                    {row.reviewed
                      ? t("reviewed")
                      : row.awaitsPayment
                        ? t("answersSaved")
                        : t("answersSent")}
                  </span>
                  {!row.reviewed && row.status === "confirmed" && (
                    <Link className="btn outline" href={`/report/${row.submissionId}`}>
                      {t("viewOrChange")}
                    </Link>
                  )}
                </div>
              )}
            {row.canAddReport && (
              <Link className="btn big" href={`/intake?appointment=${row.id}`}>
                <Icon name="file" />
                {t("tellDoctorProblem")}
              </Link>
            )}
            {row.status === "confirmed" &&
              !row.submissionId &&
              !row.canAddReport &&
              row.startsAt > new Date() && (
                <p className="quiet">{errorText(locale, "too_late_to_add_report")}</p>
              )}
            {payByText(row, locale) && (
              <p className={row.lapsed ? "warn" : "quiet"}>{payByText(row, locale)}</p>
            )}
            {row.status === "confirmed" && row.awaitsPayment && !row.canPay && (
              <p className="quiet">{errorText(locale, "call_over")}</p>
            )}
            <div className="tools">
              {row.status === "confirmed" && (
                <>
                  {row.canPay && (
                    <Link className="btn alt" href={`/appointments/${row.id}#pay`}>
                      {t("stepPay")}
                    </Link>
                  )}
                  {row.canJoin && (
                    <Link className="btn" href={`/appointments/${row.id}/call`}>
                      <Icon name="video" />
                      {t("join")}
                    </Link>
                  )}
                  {row.opensAt && (
                    <CallLater join={t("join")}>
                      {t("callOpensAt").replace(
                        "{time}",
                        formatInClinicTime(row.opensAt.toISOString(), locale),
                      )}
                    </CallLater>
                  )}
                  <Link className="btn outline" href="/records#files">
                    <Icon name="file" />
                    {t("filesLink")}
                  </Link>
                  {row.canMove && (
                    <BookVisit
                      doctorId={row.doctorId}
                      doctorName={row.doctorName}
                      locale={locale}
                      appointmentId={row.id}
                      className="btn outline"
                    />
                  )}
                  {row.canCancel && (
                    <ActionButton
                      url={`/api/appointments/${row.id}/cancel`}
                      locale={locale}
                      ask={t("cancelAsk")}
                      className="btn danger"
                    >
                      {t("cancel")}
                    </ActionButton>
                  )}
                </>
              )}
              {row.status === "completed" && (
                <Link className="btn alt" href="/records">
                  {t("navRecords")}
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

async function DoctorList({ doctorId, query }: { doctorId: string; query: Query }) {
  // The dashboard explains why a doctor cannot consult yet.
  if ((await getOwnDoctorProfile(doctorId)).status !== "approved") redirect("/dashboard");

  const status = (Object.keys(STATUS) as AppointmentStatus[]).find(
    (key) => key === query.status,
  );
  const day = clinicDay(query.day);
  const rows = await doctorAppointments(doctorId, { status, day });

  return (
    <div className="wrap page" dir="ltr">
      <h1>Appointments</h1>
      <form className="row filters tools" action="/appointments">
        <input type="date" name="day" defaultValue={day} aria-label="Day" />
        <select name="status" defaultValue={status ?? ""} aria-label="Status">
          <option value="">Every status</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="missed">Missed</option>
        </select>
        <button type="submit" className="btn">
          Filter
        </button>
        <Link className="more" href="/appointments">
          Clear
        </Link>
      </form>
      {rows.length === 0 ? (
        <div className="empty">No appointments match.</div>
      ) : (
        <VisitTable rows={rows} />
      )}
      <ListLimit count={rows.length} />
    </div>
  );
}
