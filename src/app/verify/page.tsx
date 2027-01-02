import { redirect } from "next/navigation";
import { RoundLogo } from "@/components/Logo";
import VerifyForm from "@/components/VerifyForm";
import { translator } from "@/i18n/app";
import { safeNext, signInPath } from "@/lib/next-path";
import { getLocale } from "@/lib/server/locale";
import { currentUser } from "@/lib/server/session";
import { homePathFor } from "@/packages/tenancy";

export const dynamic = "force-dynamic";

export default async function Verify({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNext((await searchParams).next);
  const user = await currentUser();
  if (!user) redirect(signInPath(next));
  if (user.role !== "patient") redirect(homePathFor(user.role));
  if (user.verified) redirect(next ?? homePathFor(user.role));
  const locale = await getLocale();
  const t = translator(locale);

  return (
    <div className="wrap page narrow">
      <RoundLogo />
      <h1>{t("verifyTitle")}</h1>
      <p className="muted">{t("verifyLead")}</p>
      <br />
      <VerifyForm locale={locale} next={next} />
    </div>
  );
}
