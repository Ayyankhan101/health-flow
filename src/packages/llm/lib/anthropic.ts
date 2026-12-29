import { z } from "zod";
import type { ExtractionResult } from "@/packages/clinical-protocol";
import { parseExtractionJson } from "./parse";
import { buildExtractionUserMessage, systemPromptFor } from "./prompts";
import type { AnthropicConfig, ExtractionRequest, LlmProvider } from "./types";

const responseSchema = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
});

export class AnthropicLlmProvider implements LlmProvider {
  readonly id = "anthropic";
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: AnthropicConfig) {
    this.baseUrl = config.baseUrl ?? "https://api.anthropic.com";
    this.timeoutMs = config.timeoutMs ?? 20_000;
  }

  async extract(request: ExtractionRequest): Promise<ExtractionResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/v1/messages`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": this.config.apiKey,
          "anthropic-version": "2026-10-21",
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.config.model,
          // One answer can fill several slots too. A reply cut short is no reply.
          max_tokens: 1500,
          system: systemPromptFor(request),
          messages: [{ role: "user", content: buildExtractionUserMessage(request) }],
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Anthropic request failed (${response.status}): ${detail.slice(0, 300)}`);
      }

      const payload = responseSchema.parse(await response.json());
      const text = payload.content
        .filter((block) => block.type === "text" && block.text)
        .map((block) => block.text)
        .join("\n")
        .trim();

      if (!text) throw new Error("Anthropic returned no text content");

      return parseExtractionJson(text);
    } finally {
      clearTimeout(timer);
    }
  }
}
