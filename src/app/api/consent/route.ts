import { hashWithSessionSecret } from "@/lib/crypto";
import { userRoute } from "@/lib/server/api";
import { grantConsent, withdrawConsent } from "@/lib/server/consent";
import { clientIp, userAgent } from "@/lib/server/http";
import { getLocale } from "@/lib/server/locale";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    await grantConsent(user.id, {
      locale: await getLocale(),
      ipHash: hashWithSessionSecret(clientIp(request)),
      userAgentHash: hashWithSessionSecret(userAgent(request)),
    });
  });
}

export async function DELETE(request: Request) {
  return userRoute(request, ["patient"], (user) => withdrawConsent(user.id));
}
