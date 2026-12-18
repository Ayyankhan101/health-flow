import PrintButton from "@/components/PrintButton";
import RecordCard from "@/components/RecordCard";
import { translator } from "@/i18n/app";
import { getLocale } from "@/lib/server/locale";
import { healthRecord } from "@/lib/server/records";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function Records() {
  const user = await requirePage("patient");
  const locale = await getLocale();
  const t = translator(locale);
  const records = await healthRecord(user.id);

  return (
    <div className="wrap page medium">
      <div className="spread">
        <h1>{t("navRecords")}</h1>
        {records.length > 0 && <PrintButton label={t("print")} />}
      </div>
      <p className="muted">{t("recordsLead")}</p>
      <div className="stack panel-list">
        {records.length === 0 ? (
          <div className="empty">{t("noRecords")}</div>
        ) : (
          records.map((entry) => (
            <RecordCard key={entry.appointmentId} entry={entry} locale={locale} />
          ))
        )}
      </div>
    </div>
  );
}
