import PrintButton from "@/components/PrintButton";
import RecordAppointment from "@/components/RecordAppointment";
import RecordCard from "@/components/RecordCard";
import RecordIntake from "@/components/RecordIntake";
import { translator } from "@/i18n/app";
import { getLocale } from "@/lib/server/locale";
import { healthRecord } from "@/lib/server/records";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function Records() {
  const user = await requirePage("patient");
  const locale = await getLocale();
  const t = translator(locale);
  const { appointments, intakes } = await healthRecord(user.id);
  const empty = appointments.length === 0 && intakes.length === 0;

  return (
    <div className="wrap page medium">
      <div className="spread">
        <h1>{t("navRecords")}</h1>
        {!empty && <PrintButton label={t("print")} />}
      </div>
      <p className="muted">{t("recordsLead")}</p>
      {empty ? (
        <div className="empty">{t("noRecords")}</div>
      ) : (
        <>
          {appointments.length > 0 && (
            <section className="stack panel-list">
              <h2>{t("recordsAppointments")}</h2>
              {appointments.map((entry) =>
                entry.status === "completed" ? (
                  <RecordCard key={entry.appointmentId} entry={entry} locale={locale} />
                ) : (
                  <RecordAppointment
                    key={entry.appointmentId}
                    entry={entry}
                    locale={locale}
                  />
                ),
              )}
            </section>
          )}
          {intakes.length > 0 && (
            <section className="stack panel-list">
              <h2>{t("recordsAnswers")}</h2>
              {intakes.map((entry) => (
                <RecordIntake key={entry.submissionId} entry={entry} locale={locale} />
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
