import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { RoundLogo } from "@/components/Logo";
import { translator } from "@/i18n/app";
import { safeNext } from "@/lib/next-path";
import { getLocale } from "@/lib/server/locale";
import { currentUser } from "@/lib/server/session";
import { homePathFor } from "@/packages/tenancy";

export const dynamic = "force-dynamic";

export default async function Register({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNext((await searchParams).next);
  const user = await currentUser();
  if (user) redirect(next ?? homePathFor(user.role));
  const locale = await getLocale();
  const t = translator(locale);

  return (
    <div className="wrap page narrow">
      <RoundLogo />
      <h1>{t("register")}</h1>
      <br />
      <AuthForm mode="register" locale={locale} next={next} />
    </div>
  );
}
