import type { ExtractionResult } from "@/packages/clinical-protocol";
import { askGroq } from "./groq-chat";
import { parseExtractionJson } from "./parse";
import { buildExtractionUserMessage, systemPromptFor } from "./prompts";
import type { ExtractionRequest, GroqConfig, LlmProvider } from "./types";

/** Uses the same system prompt and extraction schema as the Anthropic provider. */
export class GroqLlmProvider implements LlmProvider {
  readonly id = "groq";

  constructor(private readonly config: GroqConfig) {}

  async extract(request: ExtractionRequest): Promise<ExtractionResult> {
    const text = await askGroq(this.config, {
      system: systemPromptFor(request),
      user: buildExtractionUserMessage(request),
      // One answer can fill several slots too. A reply cut short is no reply.
      maxTokens: 2000,
      // The first description is worth the extra second: a line filled wrongly there
      // is a question never asked.
      effort: request.task === "extract_all" ? "medium" : "low",
      // One extraction is a small JSON object. Waiting longer than this only
      // delays the failover provider, which then has its own full timeout.
      timeoutMs: this.config.timeoutMs ?? 8_000,
    });
    return parseExtractionJson(text);
  }
}
