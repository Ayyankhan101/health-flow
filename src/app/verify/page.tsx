import { redirect } from "next/navigation";
import VerifyForm from "@/components/VerifyForm";
import { translator } from "@/i18n/app";
import { getLocale } from "@/lib/server/locale";
import { currentUser } from "@/lib/server/session";
import { homePathFor } from "@/packages/tenancy";

export const dynamic = "force-dynamic";

export default async function Verify() {
  const user = await currentUser();
  if (!user) redirect("/signin");
  if (user.role !== "patient" || user.verified) redirect(homePathFor(user.role));
  const locale = await getLocale();
  const t = translator(locale);

  return (
    <div className="wrap page narrow">
      <h1>{t("verifyTitle")}</h1>
      <p className="muted">{t("verifyLead")}</p>
      <br />
      <VerifyForm locale={locale} />
    </div>
  );
}
