import LifeLog from "@/components/LifeLog";
import PrintButton from "@/components/PrintButton";
import { translator } from "@/i18n/app";
import { getLocale } from "@/lib/server/locale";
import { healthRecord } from "@/lib/server/records";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function Records() {
  const user = await requirePage("patient", "/records");
  const locale = await getLocale();
  const t = translator(locale);
  const record = await healthRecord(user.id);
  const empty = record.appointments.length === 0 && record.intakes.length === 0;

  return (
    <div className="wrap page medium">
      <div className="spread">
        <h1>{t("navRecords")}</h1>
        {!empty && <PrintButton label={t("print")} />}
      </div>
      <p className="muted">{empty ? t("noRecords") : t("recordsLead")}</p>
      <LifeLog record={record} locale={locale} />
    </div>
  );
}
