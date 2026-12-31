import { APP_COPY } from "@/i18n/app";
import { hashWithSessionSecret } from "@/lib/crypto";
import { body, userRoute } from "@/lib/server/api";
import { grantConsent, withdrawConsent } from "@/lib/server/consent";
import { AppError } from "@/lib/server/errors";
import { clientIp, userAgent } from "@/lib/server/http";
import { LOCALES } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

/** Takes the text the patient read: a page left open may still show an earlier one. */
export async function POST(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    const { text } = await body(request);
    const locale = LOCALES.find((each) => APP_COPY.consentLabel[each] === text);
    if (!locale) throw new AppError("consent_changed", 409);
    await grantConsent(user.id, {
      locale,
      ipHash: hashWithSessionSecret(clientIp(request)),
      userAgentHash: hashWithSessionSecret(userAgent(request)),
    });
  });
}

export async function DELETE(request: Request) {
  return userRoute(request, ["patient"], (user) => withdrawConsent(user.id));
}
