import { cookies } from "next/headers";
import { body, publicRoute, text } from "@/lib/server/api";
import { resolveTheme, THEME_COOKIE } from "@/lib/theme";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return publicRoute(request, async () => {
    const theme = resolveTheme(text((await body(request)).theme));
    (await cookies()).set(THEME_COOKIE, theme, {
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  });
}
