import { AnthropicLlmProvider } from "./lib/anthropic";
import { FallbackLlmProvider } from "./lib/chain";
import { FakeEnglishTranslator, GroqEnglishTranslator } from "./lib/english";
import { ExactAnswerLlmProvider } from "./lib/exact";
import { FakeLlmProvider } from "./lib/fake";
import { GroqLlmProvider } from "./lib/groq";
import { OllamaLlmProvider } from "./lib/ollama";
import { FakeQuestionTranslator, GroqQuestionTranslator } from "./lib/question";
import type {
  EnglishTranslator,
  GroqConfig,
  LlmProvider,
  QuestionTranslator,
} from "./lib/types";

export type {
  AnthropicConfig,
  EnglishRequest,
  EnglishTranslator,
  ExtractionRequest,
  GroqConfig,
  LlmProvider,
  QuestionRequest,
  QuestionTranslator,
  SlotSpec,
  TranslatedQuestion,
} from "./lib/types";
export type { OllamaConfig } from "./lib/ollama";
export { FakeLlmProvider } from "./lib/fake";
export { ExactAnswerLlmProvider, holdsYesOrNo, namesSomething } from "./lib/exact";
export { saysNumber } from "./lib/score";
export { AnthropicLlmProvider } from "./lib/anthropic";
export { GroqLlmProvider } from "./lib/groq";
export { FakeEnglishTranslator, GroqEnglishTranslator } from "./lib/english";
export { FakeQuestionTranslator, GroqQuestionTranslator } from "./lib/question";
export { OllamaLlmProvider } from "./lib/ollama";
export { FallbackLlmProvider } from "./lib/chain";
export {
  EXTRACTION_SYSTEM_PROMPT,
  buildExtractionUserMessage,
  systemPromptFor,
} from "./lib/prompts";

const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";

const providerNames = (env: NodeJS.ProcessEnv) =>
  (env.LLM_PROVIDER ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0);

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
      model: env.GROQ_MODEL ?? DEFAULT_GROQ_MODEL,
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
  const names = providerNames(env);
  const providers = (names.length > 0 ? names : ["fake"]).map((name) =>
    buildProvider(name, env),
  );

  // Tapped choices and scale numbers never need the model; see exact.ts.
  const base = providers.length > 1 ? new FallbackLlmProvider(providers) : providers[0];
  return new ExactAnswerLlmProvider(base);
}

/** Groq, when it is one of the services in `LLM_PROVIDER` and has its key. */
const groqFor = (env: NodeJS.ProcessEnv): GroqConfig | null =>
  providerNames(env).includes("groq") && env.GROQ_API_KEY
    ? { apiKey: env.GROQ_API_KEY, model: env.GROQ_MODEL ?? DEFAULT_GROQ_MODEL }
    : null;

/**
 * Who puts the patient's words into English for the doctor, or null when none of the
 * services in `LLM_PROVIDER` can. The stand-in has a setting of its own, for the tests:
 * a site may run with `LLM_PROVIDER=fake`, and no doctor may read made-up English there.
 */
export function createEnglishTranslator(
  env: NodeJS.ProcessEnv = process.env,
): EnglishTranslator | null {
  if (env.ENGLISH_PROVIDER === "fake") return new FakeEnglishTranslator();
  const groq = groqFor(env);
  return groq && new GroqEnglishTranslator(groq);
}

/** Who puts a doctor's own question into the four languages, by the same settings. */
export function createQuestionTranslator(
  env: NodeJS.ProcessEnv = process.env,
): QuestionTranslator | null {
  if (env.ENGLISH_PROVIDER === "fake") return new FakeQuestionTranslator();
  const groq = groqFor(env);
  return groq && new GroqQuestionTranslator(groq);
}
