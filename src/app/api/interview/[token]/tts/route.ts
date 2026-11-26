import { getInterviewView } from "@/lib/server/interviews";
import { isSameOrigin } from "@/lib/server/auth";
import { json, readJson } from "@/lib/server/http";
import { consumeRateLimit } from "@/lib/server/rate-limit";
import { createTimer } from "@/lib/server/timing";
import { hashToken } from "@/packages/tenancy";
import { createSpeechProvider, synthesizeCached } from "@/packages/speech";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  if (!isSameOrigin(request)) {
    return json({ error: "Cross-origin request refused" }, 403);
  }

  const { token } = await context.params;
  const limit = await consumeRateLimit(`tts:${hashToken(token)}`, 60, 60);
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429);
  }

  const timer = createTimer("tts");
  const view = await timer.span("view", () => getInterviewView(token));
  if (!view.ok || view.completed || !view.question) {
    return json({ error: "no_question" }, 409);
  }

  const body = await readJson<{ text?: string }>(request);
  const requested = body?.text?.trim() ?? "";

  // Only approved question copy may be synthesized, never free text.
  const allowed = [view.question.text, view.question.helper].filter(Boolean) as string[];
  if (!allowed.includes(requested)) {
    return json({ error: "text_not_allowed" }, 400);
  }

  try {
    const result = await timer.span("synthesize", () =>
      synthesizeCached(createSpeechProvider(), {
        text: requested,
        locale: view.locale,
      }),
    );
    return new Response(Buffer.from(result.audio), {
      status: 200,
      headers: {
        "content-type": result.contentType,
        "cache-control": "no-store",
        "x-robots-tag": "noindex",
      },
    });
  } catch {
    return json({ error: "tts_unavailable" }, 503);
  } finally {
    timer.flush({ locale: view.locale });
  }
}
