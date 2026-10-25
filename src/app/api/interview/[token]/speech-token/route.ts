import { getInterviewView } from "@/lib/server/interviews";
import { isSameOrigin } from "@/lib/server/auth";
import { json } from "@/lib/server/http";
import { consumeRateLimit } from "@/lib/server/rate-limit";
import { hashToken } from "@/packages/tenancy";
import { createSpeechProvider } from "@/packages/speech";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  if (!isSameOrigin(request)) {
    return json({ error: "Cross-origin request refused" }, 403);
  }

  const { token } = await context.params;
  const limit = await consumeRateLimit(`speech:${hashToken(token)}`, 8, 60);
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  const view = await getInterviewView(token);
  if (!view.ok || view.needsConsent || view.completed || !view.voiceEnabled) {
    return json({ provider: "fake", token: null, url: null, expiresInSeconds: 0 });
  }

  try {
    const session = await createSpeechProvider().createRealtimeSession({
      locale: view.locale,
    });
    return json(session);
  } catch {
    return json({ provider: "fake", token: null, url: null, expiresInSeconds: 0 });
  }
}
