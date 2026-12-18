import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { getLocale } from "@/lib/server/locale";
import { currentUser } from "@/lib/server/session";
import { homePathFor } from "@/packages/tenancy";

export const dynamic = "force-dynamic";

export default async function Join() {
  const user = await currentUser();
  if (user) redirect(homePathFor(user.role));
  const locale = await getLocale();

  return (
    <div className="wrap page narrow" dir="ltr">
      <h1>Join as a doctor</h1>
      <br />
      <AuthForm mode="join" locale={locale} />
    </div>
  );
}
