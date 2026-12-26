import Link from "next/link";
import { redirect } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import Avatar from "@/components/Avatar";
import BookVisit from "@/components/BookVisit";
import Icon from "@/components/Icon";
import type { AppointmentStatus } from "@/db/schema";
import { errorText, specialtyLabel, translator, type CopyKey } from "@/i18n/app";
import { verificationReason } from "@/lib/server/admin";
import { doctorAppointments, patientAppointments } from "@/lib/server/appointments";
import { getOwnDoctorProfile } from "@/lib/server/doctors";
import { getLocale } from "@/lib/server/locale";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

const STATUS: Record<AppointmentStatus, { key: CopyKey; tag: string }> = {
  confirmed: { key: "statusConfirmed", tag: "tag" },
  completed: { key: "statusCompleted", tag: "tag" },
  cancelled: { key: "statusCancelled", tag: "tag off" },
  missed: { key: "statusMissed", tag: "tag pending" },
};

type Query = { status?: string; day?: string };

export default async function Appointments({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const user = await requirePage("patient", "doctor", "admin");
  if (user.role === "admin") redirect("/admin/appointments");
  if (user.role === "doctor") {
    return <DoctorList doctorId={user.id} query={await searchParams} />;
  }
  return <PatientList patientId={user.id} locale={await getLocale()} />;
}

async function PatientList({ patientId, locale }: { patientId: string; locale: Locale }) {
  const t = translator(locale);
  const rows = await patientAppointments(patientId);

  return (
    <div className="wrap page medium">
      <h1>{t("navAppointments")}</h1>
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
                <Avatar name={row.doctorName} />
                <span>
                  <h3>{row.doctorName}</h3>
                  <span className="muted">{specialtyLabel(row.specialty, locale)}</span>
                </span>
              </div>
              <span className={STATUS[row.status].tag}>{t(STATUS[row.status].key)}</span>
            </div>
            <p className="row">
              <Icon name="calendar" />
              {formatInClinicTime(row.startsAt.toISOString(), locale)} ·{" "}
              {t("pakistanTime")}
            </p>
            {row.submissionId &&
              (row.status === "confirmed" || row.status === "completed") && (
                <span className={row.reviewed ? "tag" : "tag pending"}>
                  {row.reviewed ? t("reviewed") : t("notReviewed")}
                </span>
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
            <div className="tools">
              {row.status === "confirmed" && (
                <>
                  {row.awaitsPayment && (
                    <Link className="btn alt" href={`/appointments/${row.id}`}>
                      {t("stepPay")}
                    </Link>
                  )}
                  <Link className="btn" href={`/appointments/${row.id}/call`}>
                    <Icon name="video" />
                    {t("join")}
                  </Link>
                  <BookVisit
                    doctorId={row.doctorId}
                    doctorName={row.doctorName}
                    locale={locale}
                    appointmentId={row.id}
                    className="btn outline"
                  />
                  <ActionButton
                    url={`/api/appointments/${row.id}/cancel`}
                    locale={locale}
                    ask={t("cancelAsk")}
                    className="btn danger"
                  >
                    {t("cancel")}
                  </ActionButton>
                </>
              )}
              {row.status === "completed" && (
                <Link className="btn alt" href="/records">
                  {t("navRecords")}
                </Link>
              )}
              {row.submissionId && !row.reviewed && row.status === "confirmed" && (
                <Link className="btn outline" href={`/report/${row.submissionId}`}>
                  {t("viewReport")}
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
  const profile = await getOwnDoctorProfile(doctorId);
  if (profile.status !== "approved") {
    const reason = await verificationReason(doctorId);
    return (
      <div className="wrap page medium" dir="ltr">
        <h1>Appointments</h1>
        <div className="panel stack">
          <span className="tag pending">Verification: {profile.status}</span>
          <p>
            {profile.status === "pending"
              ? "An administrator has to verify your documents before patients can book you."
              : profile.status === "rejected"
                ? "Your application was not approved. Correct your details or upload a new document in your profile to send it back for review."
                : "Your account is suspended, so patients cannot book you. Contact the administrator."}
          </p>
          {reason && (
            <p className="warn" dir="auto">
              Reason: {reason}
            </p>
          )}
          <Link className="btn" href="/profile">
            Open my profile
          </Link>
        </div>
      </div>
    );
  }

  const status = (Object.keys(STATUS) as AppointmentStatus[]).find(
    (key) => key === query.status,
  );
  const day = /^\d{4}-\d{2}-\d{2}$/.test(query.day ?? "") ? query.day : undefined;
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
        <div className="panel scroll">
          <table>
            <thead>
              <tr>
                <th>Time (PKT)</th>
                <th>Patient</th>
                <th>Status</th>
                <th>Report</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{formatInClinicTime(row.startsAt.toISOString())}</td>
                  <td>{row.patientName}</td>
                  <td>
                    <span className={STATUS[row.status].tag}>{row.status}</span>
                  </td>
                  <td>
                    {row.redFlag && <span className="tag pending">Warning flag</span>}{" "}
                    {row.awaitsPayment
                      ? "Awaiting payment"
                      : row.hasReport
                        ? row.reviewed
                          ? "Reviewed"
                          : "Not yet reviewed"
                        : "None"}
                  </td>
                  <td>
                    {row.status !== "cancelled" && (
                      <Link className="btn mini alt" href={`/appointments/${row.id}`}>
                        Open
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
