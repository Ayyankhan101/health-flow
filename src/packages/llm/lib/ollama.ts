import { z } from "zod";
import type { ExtractionResult } from "@/packages/clinical-protocol";
import { parseExtractionJson } from "./parse";
import { EXTRACTION_SYSTEM_PROMPT, buildExtractionUserMessage } from "./prompts";
import type { ExtractionRequest, LlmProvider } from "./types";

const responseSchema = z.object({
  message: z.object({ content: z.string().nullable() }),
});

export interface OllamaConfig {
  model: string;
  /** Ollama base URL, defaults to http://127.0.0.1:11434 */
  baseUrl?: string;
  timeoutMs?: number;
}

/**
 * The local text brain from the multilingual voice plan (qwen2.5:3b served
 * by Ollama on the same CPU box). It joins the extraction chain like any
 * other provider: same system prompt, same schema, deterministic fallback
 * to the question bank when it is unreachable. It never writes to the
 * patient — questions come from the bank, never from a model.
 */
export class OllamaLlmProvider implements LlmProvider {
  readonly id = "ollama";
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: OllamaConfig) {
    this.baseUrl = config.baseUrl ?? "http://127.0.0.1:11434";
    this.timeoutMs = config.timeoutMs ?? 30_000;
  }

  async extract(request: ExtractionRequest): Promise<ExtractionResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.config.model,
          stream: false,
          format: "json",
          // A CPU box reloads the weights after ~5 idle minutes; pinning the
          // model keeps every turn after the first at inference speed.
          keep_alive: "30m",
          messages: [
            { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
            { role: "user", content: buildExtractionUserMessage(request) },
          ],
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Ollama request failed (${response.status}): ${detail.slice(0, 300)}`);
      }

      const payload = responseSchema.parse(await response.json());
      const text = (payload.message.content ?? "").trim();

      if (!text) throw new Error("Ollama returned no text content");

      return parseExtractionJson(text);
    } finally {
      clearTimeout(timer);
    }
  }
}
