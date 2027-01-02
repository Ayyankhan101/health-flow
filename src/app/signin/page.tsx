import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { RoundLogo } from "@/components/Logo";
import { translator } from "@/i18n/app";
import { safeNext } from "@/lib/next-path";
import { getLocale } from "@/lib/server/locale";
import { currentUser } from "@/lib/server/session";
import { homePathFor } from "@/packages/tenancy";

export const dynamic = "force-dynamic";

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ removed?: string; next?: string | string[] }>;
}) {
  const query = await searchParams;
  const next = safeNext(query.next);
  const user = await currentUser();
  if (user) redirect(next ?? homePathFor(user.role));
  const locale = await getLocale();
  const t = translator(locale);

  return (
    <div className="wrap page narrow">
      <RoundLogo />
      <h1>{t("signIn")}</h1>
      <br />
      {query.removed && (
        <p className="success" role="status">
          {t("accountRemoved")}
        </p>
      )}
      <AuthForm mode="signin" locale={locale} next={next} />
    </div>
  );
}
