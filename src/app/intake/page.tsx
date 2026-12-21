import Intake from "@/components/Intake";
import { translator } from "@/i18n/app";
import { activeConsent } from "@/lib/server/consent";
import { currentDraft } from "@/lib/server/intake";
import { getLocale } from "@/lib/server/locale";
import { orNotFound } from "@/lib/server/page";
import { requirePage } from "@/lib/server/session";
import { patientVisit } from "@/lib/server/visit";

export const dynamic = "force-dynamic";

export default async function IntakePage({
  searchParams,
}: {
  searchParams: Promise<{ appointment?: string }>;
}) {
  const user = await requirePage("patient");
  const locale = await getLocale();
  const t = translator(locale);
  const { appointment } = await searchParams;
  const visit = appointment ? await orNotFound(patientVisit(user.id, appointment)) : null;
  const [current, consent] = await Promise.all([
    currentDraft(user.id),
    activeConsent(user.id),
  ]);
  // Describing a booked visit resumes that visit's own draft, never another one.
  const draft = !visit || current?.submissionId === visit.submissionId ? current : null;

  return (
    <div className="wrap page medium">
      <h1>{t("intakeTitle")}</h1>
      <p className="muted">{t("intakeLead")}</p>
      <Intake
        locale={locale}
        initial={draft}
        consented={Boolean(consent)}
        appointmentId={visit?.id}
      />
    </div>
  );
}
