import { z } from "zod";
import type { ExtractionResult } from "@/packages/clinical-protocol";
import { parseExtractionJson } from "./parse";
import { buildExtractionUserMessage, systemPromptFor } from "./prompts";
import type { ExtractionRequest, GroqConfig, LlmProvider } from "./types";

const responseSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })),
});

/**
 * Groq speaks the OpenAI chat-completions shape at
 * https://api.groq.com/openai/v1, so this provider reuses the same
 * system prompt and extraction schema as the Anthropic one.
 */
export class GroqLlmProvider implements LlmProvider {
  readonly id = "groq";
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: GroqConfig) {
    this.baseUrl = config.baseUrl ?? "https://api.groq.com/openai/v1";
    // One extraction is a small JSON object. Waiting longer than this only
    // delays the failover provider, which then has its own full timeout.
    this.timeoutMs = config.timeoutMs ?? 8_000;
  }

  async extract(request: ExtractionRequest): Promise<ExtractionResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.config.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.config.model,
          // One answer can fill several slots too. A reply cut short is no reply.
          max_tokens: 2000,
          temperature: 0,
          response_format: { type: "json_object" },
          // gpt-oss models reason before answering, and those tokens are most of
          // the latency for a slot this small. The first description is worth the
          // extra second: a line filled wrongly there is a question never asked.
          // Other models reject the field.
          ...(this.config.model.includes("gpt-oss")
            ? { reasoning_effort: request.task === "extract_all" ? "medium" : "low" }
            : {}),
          messages: [
            { role: "system", content: systemPromptFor(request) },
            { role: "user", content: buildExtractionUserMessage(request) },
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

      return parseExtractionJson(text);
    } finally {
      clearTimeout(timer);
    }
  }
}
