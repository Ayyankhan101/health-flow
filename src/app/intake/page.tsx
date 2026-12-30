import { redirect } from "next/navigation";
import Intake from "@/components/Intake";
import {
  appointmentForReport,
  patientAppointments,
  savedReportPreview,
} from "@/lib/server/appointments";
import { activeConsent } from "@/lib/server/consent";
import { currentDraft } from "@/lib/server/intake";
import { getLocale } from "@/lib/server/locale";
import { queryUuid } from "@/lib/server/page";
import { canReadAloud } from "@/lib/server/read-aloud";
import { requirePage } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";
import { bookedAppointment, visitForAnswers } from "@/lib/visit-for-answers";

export const dynamic = "force-dynamic";

export default async function IntakePage({
  searchParams,
}: {
  searchParams: Promise<{ appointment?: string | string[] }>;
}) {
  const user = await requirePage("patient");
  const locale = await getLocale();
  // An id, or "none" once the patient has said that this is about something else.
  const { appointment } = await searchParams;
  const requested = queryUuid(appointment);
  const [draft, consent, asked, visits] = await Promise.all([
    currentDraft(user.id),
    activeConsent(user.id),
    requested ? appointmentForReport(user.id, requested) : null,
    appointment === undefined ? patientAppointments(user.id) : [],
  ]);
  // It is too close to its time, or has its answers already: the appointments page says
  // so. An open draft is still shown, to be saved without a visit.
  if (requested && !asked?.open && !draft) redirect("/appointments");
  const target = asked?.open
    ? asked
    : visitForAnswers(visits, draft?.summary.templateId ?? null);
  const saved = target && !draft ? await savedReportPreview(user.id) : null;

  return (
    <div className="wrap page medium">
      <Intake
        locale={locale}
        initial={draft}
        loadedAt={Date.now()}
        initialStarted={draft ? formatInClinicTime(draft.startedAt, locale) : null}
        consented={Boolean(consent)}
        readsAloud={canReadAloud()}
        appointment={target && bookedAppointment(target, !requested, locale)}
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
