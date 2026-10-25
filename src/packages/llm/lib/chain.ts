import type { ExtractionRequest, LlmProvider } from "./types";

/**
 * Failover across real providers in configured order (e.g. anthropic,groq).
 * The first successful extraction wins; when every provider throws, the last
 * error propagates — callers (submitTurn) then fall back to the
 * deterministic FakeLlmProvider, so one vendor outage never stops an
 * interview. A provider that succeeds must never be second-guessed: results
 * are returned verbatim, not merged.
 */
export class FallbackLlmProvider implements LlmProvider {
  readonly id: string;

  constructor(private readonly providers: readonly LlmProvider[]) {
    if (providers.length === 0) {
      throw new Error("FallbackLlmProvider requires at least one provider");
    }
    this.id = providers.map((provider) => provider.id).join("+");
  }

  async extract(request: ExtractionRequest) {
    let lastError: unknown = new Error("no LLM provider was attempted");
    for (const provider of this.providers) {
      try {
        return await provider.extract(request);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("all LLM providers failed");
  }
}
