import { AnthropicLlmProvider } from "./lib/anthropic";
import { FallbackLlmProvider } from "./lib/chain";
import { ExactAnswerLlmProvider } from "./lib/exact";
import { FakeLlmProvider } from "./lib/fake";
import { GroqLlmProvider } from "./lib/groq";
import { OllamaLlmProvider } from "./lib/ollama";
import type { LlmProvider } from "./lib/types";

export type {
  AnthropicConfig,
  ExtractionRequest,
  GroqConfig,
  LlmProvider,
  SlotSpec,
} from "./lib/types";
export type { OllamaConfig } from "./lib/ollama";
export { FakeLlmProvider } from "./lib/fake";
export { ExactAnswerLlmProvider, holdsYesOrNo, namesSomething } from "./lib/exact";
export { saysNumber } from "./lib/score";
export { AnthropicLlmProvider } from "./lib/anthropic";
export { GroqLlmProvider } from "./lib/groq";
export { OllamaLlmProvider } from "./lib/ollama";
export { FallbackLlmProvider } from "./lib/chain";
export {
  EXTRACTION_SYSTEM_PROMPT,
  buildExtractionUserMessage,
  systemPromptFor,
} from "./lib/prompts";

function buildProvider(name: string, env: NodeJS.ProcessEnv): LlmProvider {
  if (name === "anthropic") {
    if (!env.ANTHROPIC_API_KEY) {
      throw new Error("LLM_PROVIDER=anthropic requires ANTHROPIC_API_KEY");
    }
    return new AnthropicLlmProvider({
      apiKey: env.ANTHROPIC_API_KEY,
      model: env.ANTHROPIC_MODEL ?? "claude-haiku-4-5",
    });
  }

  if (name === "groq") {
    if (!env.GROQ_API_KEY) {
      throw new Error("LLM_PROVIDER=groq requires GROQ_API_KEY");
    }
    return new GroqLlmProvider({
      apiKey: env.GROQ_API_KEY,
      model: env.GROQ_MODEL ?? "openai/gpt-oss-120b",
    });
  }

  if (name === "ollama") {
    return new OllamaLlmProvider({
      model: env.OLLAMA_MODEL ?? "qwen2.5:3b",
      baseUrl: env.OLLAMA_URL,
      keepAlive: env.OLLAMA_KEEP_ALIVE,
    });
  }

  return new FakeLlmProvider();
}

/**
 * `LLM_PROVIDER` accepts one provider (`fake`, `anthropic`, `groq`) or a
 * comma-separated failover list in order of preference, e.g.
 * `anthropic,groq`: each real provider is tried before the next, and the
 * caller's deterministic fallback still applies if the whole chain fails.
 */
export function createLlmProvider(env: NodeJS.ProcessEnv = process.env): LlmProvider {
  const names = (env.LLM_PROVIDER ?? "fake")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0);
  const providers = (names.length > 0 ? names : ["fake"]).map((name) =>
    buildProvider(name, env),
  );

  // Tapped choices and scale numbers never need the model; see exact.ts.
  const base = providers.length > 1 ? new FallbackLlmProvider(providers) : providers[0];
  return new ExactAnswerLlmProvider(base);
}
