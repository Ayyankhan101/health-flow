import Intake from "@/components/Intake";
import { translator } from "@/i18n/app";
import { activeConsent } from "@/lib/server/consent";
import { currentDraft } from "@/lib/server/intake";
import { getLocale } from "@/lib/server/locale";
import { requirePage } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function IntakePage() {
  const user = await requirePage("patient");
  const locale = await getLocale();
  const t = translator(locale);
  const [draft, consent] = await Promise.all([
    currentDraft(user.id),
    activeConsent(user.id),
  ]);

  return (
    <div className="wrap page medium">
      <h1>{t("intakeTitle")}</h1>
      <p className="muted">{t("intakeLead")}</p>
      <Intake locale={locale} initial={draft} consented={Boolean(consent)} />
    </div>
  );
}
