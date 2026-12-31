import HealthRecords from "@/components/HealthRecords";
import { getLocale } from "@/lib/server/locale";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Reads nothing of the record: the patient's password fetches it, see `wholeRecord`. */
export default async function Records() {
  await requirePage("patient", "/records");
  return (
    <div className="wrap page medium">
      <HealthRecords locale={await getLocale()} />
    </div>
  );
}
