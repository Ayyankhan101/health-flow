import { z } from "zod";
import type { GroqConfig } from "./types";

const responseSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })),
});

/**
 * One question to Groq that is answered with a JSON object, given back as text.
 * Groq speaks the OpenAI chat-completions shape at https://api.groq.com/openai/v1.
 */
export async function askGroq(
  config: GroqConfig,
  ask: {
    system: string;
    user: string;
    maxTokens: number;
    effort: "low" | "medium";
    timeoutMs: number;
  },
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ask.timeoutMs);

  try {
    const baseUrl = config.baseUrl ?? "https://api.groq.com/openai/v1";
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        max_tokens: ask.maxTokens,
        temperature: 0,
        response_format: { type: "json_object" },
        // gpt-oss models reason before answering, and those tokens are most of the
        // latency for an answer this small. Other models reject the field.
        ...(config.model.includes("gpt-oss") ? { reasoning_effort: ask.effort } : {}),
        messages: [
          { role: "system", content: ask.system },
          { role: "user", content: ask.user },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Groq request failed (${response.status}): ${detail.slice(0, 300)}`,
      );
    }

    const payload = responseSchema.parse(await response.json());
    const text = (payload.choices[0]?.message?.content ?? "").trim();
    if (!text) throw new Error("Groq returned no text content");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/** The message of `JSON.parse` quotes the text, which is about a patient's health. */
export function parseTranslation(reply: string): unknown {
  try {
    return JSON.parse(reply);
  } catch {
    throw new Error("The translation is not JSON");
  }
}
