import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { translator } from "@/i18n/app";
import { getLocale } from "@/lib/server/locale";
import { currentUser } from "@/lib/server/session";
import { homePathFor } from "@/packages/tenancy";

export const dynamic = "force-dynamic";

export default async function Register() {
  const user = await currentUser();
  if (user) redirect(homePathFor(user.role));
  const locale = await getLocale();
  const t = translator(locale);

  return (
    <div className="wrap page narrow">
      <h1>{t("register")}</h1>
      <br />
      <AuthForm mode="register" locale={locale} />
    </div>
  );
}
