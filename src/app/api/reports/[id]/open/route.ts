import { body, text, userRoute } from "@/lib/server/api";
import { getLocale } from "@/lib/server/locale";
import { openReport } from "@/lib/server/report-page";

export const dynamic = "force-dynamic";

/** One saved report for its patient. A POST, so the password is never part of an address. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    return openReport(
      user.id,
      id,
      { password: text(data.password), pass: text(data.pass) },
      {
        appointment: text(data.appointment),
        refused: text(data.refused),
        locale: await getLocale(),
      },
    );
  });
}
