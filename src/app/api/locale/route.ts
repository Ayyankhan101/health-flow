import { cookies } from "next/headers";
import { setAccountLocale } from "@/lib/server/accounts";
import { body, publicRoute, text } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
import { LOCALE_COOKIE } from "@/lib/server/locale";
import { currentUser } from "@/lib/server/session";
import { isLocale } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return publicRoute(request, async () => {
    const locale = text((await body(request)).locale);
    if (!isLocale(locale)) throw new AppError("invalid_locale");
    (await cookies()).set(LOCALE_COOKIE, locale, {
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    const user = await currentUser();
    if (user) await setAccountLocale(user.id, locale);
  });
}
