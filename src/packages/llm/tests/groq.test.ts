import { afterEach, describe, expect, it, vi } from "vitest";
import { GroqLlmProvider, createLlmProvider } from "../index";

const config = { apiKey: "gsk-test-key", model: "llama-3.3-70b-versatile" };

function request() {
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

function chatResponse(content: string | null) {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Groq provider", () => {
  it("sends the documented headers and request body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      chatResponse(
        '{"intent":"answer","updates":[{"slot":"duration","value":"two days","quote":"two days"}]}',
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new GroqLlmProvider(config);
    await provider.extract(request());

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(init.method).toBe("POST");
    expect(init.headers["authorization"]).toBe("Bearer gsk-test-key");
    expect(init.headers["content-type"]).toBe("application/json");

    const body = JSON.parse(init.body);
    expect(body.model).toBe("llama-3.3-70b-versatile");
    expect(body.max_tokens).toBeGreaterThan(0);
    expect(body.temperature).toBe(0);
    const messages = body.messages;
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toMatch(/never diagnose/i);
    expect(messages[1].role).toBe("user");
    expect(JSON.parse(messages[1].content).patient_utterance).toBe("two days");
  });

  it("parses JSON wrapped in a code fence", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        chatResponse(
          '```json\n{"intent":"answer","updates":[{"slot":"duration","value":"two days","quote":"two days"}]}\n```',
        ),
      ),
    );
    const provider = new GroqLlmProvider(config);
    const result = await provider.extract(request());
    expect(result.updates[0]?.value).toBe("two days");
  });

  it("throws on a non-200 response so the caller can fall back", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("rate limit exceeded", { status: 429 })),
    );
    const provider = new GroqLlmProvider(config);
    await expect(provider.extract(request())).rejects.toThrow(/429/);
  });

  it("throws when the model returns no text", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(chatResponse("   ")));
    const provider = new GroqLlmProvider(config);
    await expect(provider.extract(request())).rejects.toThrow(/no text/i);
  });

  it("throws when content is null rather than treating it as an answer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(chatResponse(null)));
    const provider = new GroqLlmProvider(config);
    await expect(provider.extract(request())).rejects.toThrow(/no text/i);
  });

  it("throws on malformed JSON rather than trusting it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(chatResponse("sure, two days")));
    const provider = new GroqLlmProvider(config);
    await expect(provider.extract(request())).rejects.toThrow();
  });
});

describe("createLlmProvider with LLM_PROVIDER=groq", () => {
  it("returns the Groq provider when GROQ_API_KEY is set", () => {
    const provider = createLlmProvider({
      ...process.env,
      LLM_PROVIDER: "groq",
      GROQ_API_KEY: "gsk-test-key",
      GROQ_MODEL: "openai/gpt-oss-120b",
    });
    expect(provider.id).toBe("groq");
  });

  it("fails loudly when GROQ_API_KEY is missing", () => {
    expect(() =>
      createLlmProvider({ ...process.env, LLM_PROVIDER: "groq", GROQ_API_KEY: undefined }),
    ).toThrow(/GROQ_API_KEY/);
  });
});
