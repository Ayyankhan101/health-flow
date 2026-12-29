import { redirect } from "next/navigation";
import Intake from "@/components/Intake";
import { translator } from "@/i18n/app";
import { appointmentForReport, savedReportPreview } from "@/lib/server/appointments";
import { activeConsent } from "@/lib/server/consent";
import { currentDraft } from "@/lib/server/intake";
import { getLocale } from "@/lib/server/locale";
import { queryUuid } from "@/lib/server/page";
import { canReadAloud } from "@/lib/server/read-aloud";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function IntakePage({
  searchParams,
}: {
  searchParams: Promise<{ appointment?: string | string[] }>;
}) {
  const user = await requirePage("patient");
  const locale = await getLocale();
  const t = translator(locale);
  const requested = queryUuid((await searchParams).appointment);
  const [draft, consent, target] = await Promise.all([
    currentDraft(user.id),
    activeConsent(user.id),
    // Only an appointment of theirs without answers; anything else is ignored.
    requested ? appointmentForReport(user.id, requested) : null,
  ]);
  // Booked so close to its time that the doctor cannot review answers first: say so
  // on the appointments page rather than open a page that quietly ignores it.
  if (target && !target.open) redirect("/appointments");
  const saved = target ? await savedReportPreview(user.id) : null;

  return (
    <div className="wrap page medium">
      <h1>{t("intakeTitle")}</h1>
      <p className="muted">{t("intakeLead")}</p>
      <Intake
        locale={locale}
        initial={draft}
        loadedAt={Date.now()}
        initialStarted={draft ? formatInClinicTime(draft.startedAt, locale) : null}
        consented={Boolean(consent)}
        readsAloud={canReadAloud()}
        appointment={
          target
            ? {
                id: target.id,
                doctorName: target.doctorName,
                specialty: target.specialty,
                when: formatInClinicTime(target.startsAt.toISOString(), locale),
              }
            : null
        }
        saved={
          saved
            ? {
                submissionId: saved.submissionId,
                specialty: saved.specialty,
                when: formatInClinicTime(saved.submittedAt.toISOString(), locale),
                words: saved.words,
              }
            : null
        }
      />
    </div>
  );
}
