import HealthRecords from "@/components/HealthRecords";
import { activeConsent } from "@/lib/server/consent";
import { countPatientFiles } from "@/lib/server/files";
import { getLocale } from "@/lib/server/locale";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/**
 * Reads nothing of the record: the patient's password fetches it, see `openOwnRecord`.
 * How many files there are is known before it, to say when no more can be added.
 */
export default async function Records() {
  const user = await requirePage("patient", "/records");
  const [locale, consent, fileCount] = await Promise.all([
    getLocale(),
    activeConsent(user.id),
    countPatientFiles(user.id),
  ]);
  return (
    <div className="wrap page medium">
      <HealthRecords locale={locale} consented={Boolean(consent)} fileCount={fileCount} />
    </div>
  );
}
