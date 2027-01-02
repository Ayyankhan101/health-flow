import { redirect } from "next/navigation";
import Intake from "@/components/Intake";
import { patientAppointments, savedReportPreview } from "@/lib/server/appointments";
import { activeConsent } from "@/lib/server/consent";
import { countPatientFiles } from "@/lib/server/files";
import { currentDraft } from "@/lib/server/intake";
import { getLocale } from "@/lib/server/locale";
import { queryUuid } from "@/lib/server/page";
import { canReadAloud } from "@/lib/server/read-aloud";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";
import { bookedAppointment, visitForAnswers, whyClosed } from "@/lib/visit-for-answers";
import { intakeTemplateFor } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

export default async function IntakePage({
  searchParams,
}: {
  searchParams: Promise<{ appointment?: string | string[] }>;
}) {
  // An id, or "none" once the patient has said that this is about something else.
  const { appointment } = await searchParams;
  const requested = queryUuid(appointment);
  const user = await requirePage(
    "patient",
    requested ? `/intake?appointment=${requested}` : "/intake",
  );
  const locale = await getLocale();
  const [draft, consent, fileCount, visits] = await Promise.all([
    currentDraft(user.id),
    activeConsent(user.id),
    countPatientFiles(user.id),
    requested || appointment === undefined ? patientAppointments(user.id) : [],
  ]);
  const asked = visits.find((visit) => visit.id === requested);
  const closed = requested && !asked?.canAddReport ? whyClosed(asked) : null;
  // The appointments page shows how that visit stands. An open draft is still shown
  // here, with the reason, to be saved without a visit.
  if (closed && !draft) redirect("/appointments");
  const target = requested
    ? !closed && asked
    : visitForAnswers(visits, draft?.summary.templateId ?? null);
  const earlier = target && !draft ? await savedReportPreview(user.id) : null;
  // Answers for another field are offered only to a visit that the patient named.
  const fits =
    requested ||
    (target &&
      (intakeTemplateFor(target.specialty).specialty ?? null) === earlier?.specialty);
  const saved = fits ? earlier : null;

  return (
    <div className="wrap page medium">
      <Intake
        locale={locale}
        initial={draft}
        loadedAt={Date.now()}
        initialStarted={draft ? formatInClinicTime(draft.startedAt, locale) : null}
        consented={Boolean(consent)}
        readsAloud={canReadAloud()}
        fileCount={fileCount}
        appointment={target ? bookedAppointment(target, !requested, locale) : null}
        closed={closed}
        saved={
          saved
            ? {
                submissionId: saved.submissionId,
                specialty: saved.specialty,
                when: formatInClinicTime(saved.submittedAt.toISOString(), locale),
                warning: saved.warning,
              }
            : null
        }
      />
    </div>
  );
}
