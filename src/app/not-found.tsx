import ProblemScreen from "@/components/ProblemScreen";
import { translator } from "@/i18n/app";
import { getLocale } from "@/lib/server/locale";
import { currentUser } from "@/lib/server/session";

/** A page that does not exist, or one the person may not see, in the person's language. */
export default async function NotFound() {
  const [locale, user] = await Promise.all([getLocale(), currentUser()]);
  const role = user?.role ?? null;
  return (
    <ProblemScreen
      message={translator(role === "patient" || !role ? locale : "en")("pageNotFound")}
      locale={locale}
      role={role}
    />
  );
}
