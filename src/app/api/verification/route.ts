import { body, text, userRoute } from "@/lib/server/api";
import { confirmVerification, issueVerification } from "@/lib/server/verification";

export const dynamic = "force-dynamic";

/** Without a code: send one. With a code: check it. */
export async function POST(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    const code = text((await body(request)).code).trim();
    if (!code) return issueVerification(user.id);
    await confirmVerification(user.id, code);
    return { ok: true };
  });
}
