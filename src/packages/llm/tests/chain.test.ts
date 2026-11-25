import { describe, expect, it } from "vitest";
import {
  ExactAnswerLlmProvider,
  FallbackLlmProvider,
  FakeLlmProvider,
  createLlmProvider,
  type ExtractionRequest,
  type LlmProvider,
} from "../index";

function request(): ExtractionRequest {
  return {
    utterance: "two days",
    locale: "en" as const,
    templateId: "general",
    question: {
      id: "general.duration",
      slot: "duration" as const,
      kind: "text" as const,
      text: "How long has it been going on?",
    },
    allowedSlots: [{ key: "duration" as const, kind: "text" as const }],
    alreadyProvided: [],
  };
}

function okProvider(id: string, calls: string[]): LlmProvider {
  const fake = new FakeLlmProvider();
  return {
    id,
    extract: async (req) => {
      calls.push(id);
      return fake.extract(req);
    },
  };
}

function failingProvider(id: string, message: string, calls: string[]): LlmProvider {
  return {
    id,
    extract: async () => {
      calls.push(id);
      throw new Error(message);
    },
  };
}

describe("FallbackLlmProvider", () => {
  it("returns the first provider's result without touching the rest", async () => {
    const calls: string[] = [];
    const chain = new FallbackLlmProvider([
      okProvider("first", calls),
      okProvider("second", calls),
    ]);

    const result = await chain.extract(request());
    expect(result.intent).toBeTruthy();
    expect(calls).toEqual(["first"]);
    expect(chain.id).toBe("first+second");
  });

  it("falls through to the next provider when one throws", async () => {
    const calls: string[] = [];
    const chain = new FallbackLlmProvider([
      failingProvider("first", "vendor down", calls),
      okProvider("second", calls),
    ]);

    const result = await chain.extract(request());
    expect(result.intent).toBeTruthy();
    expect(calls).toEqual(["first", "second"]);
  });

  it("throws the last provider's error when the whole chain fails", async () => {
    const calls: string[] = [];
    const chain = new FallbackLlmProvider([
      failingProvider("first", "vendor down", calls),
      failingProvider("second", "quota exhausted", calls),
    ]);

    await expect(chain.extract(request())).rejects.toThrow(/quota exhausted/);
    expect(calls).toEqual(["first", "second"]);
  });

  it("refuses to be built with no providers", () => {
    expect(() => new FallbackLlmProvider([])).toThrow(/at least one provider/);
  });
});

describe("createLlmProvider with a provider list", () => {
  it("builds an ordered chain from a comma-separated LLM_PROVIDER", () => {
    const provider = createLlmProvider({
      ...process.env,
      LLM_PROVIDER: "anthropic,groq",
      ANTHROPIC_API_KEY: "sk-ant-test",
      GROQ_API_KEY: "gsk-test",
    });
    // Wrapped so tapped choices skip the model; the id still names the chain.
    expect(provider).toBeInstanceOf(ExactAnswerLlmProvider);
    expect(provider.id).toBe("anthropic+groq");
  });

  it("still fails loudly when a listed provider's key is missing", () => {
    expect(() =>
      createLlmProvider({
        ...process.env,
        LLM_PROVIDER: "anthropic,groq",
        ANTHROPIC_API_KEY: undefined,
        GROQ_API_KEY: "gsk-test",
      }),
    ).toThrow(/ANTHROPIC_API_KEY/);
  });

  it("keeps a single provider unwrapped", () => {
    expect(
      createLlmProvider({ ...process.env, LLM_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "sk-ant-test" })
        .id,
    ).toBe("anthropic");
    expect(createLlmProvider({ ...process.env, LLM_PROVIDER: "groq", GROQ_API_KEY: "gsk-test" }).id).toBe(
      "groq",
    );
  });

  it("treats an empty LLM_PROVIDER as fake", () => {
    expect(createLlmProvider({ ...process.env, LLM_PROVIDER: "  " }).id).toBe("fake");
  });
});
