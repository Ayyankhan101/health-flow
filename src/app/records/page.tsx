import PrintButton from "@/components/PrintButton";
import LifeLog from "@/components/LifeLog";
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
        <PrintButton label={t("print")} />
      </div>
      <p className="muted">{t("logLead")}</p>
      <div className="stack panel-list">
        <LifeLog entries={records} locale={locale} />
      </div>
    </div>
  );
}
