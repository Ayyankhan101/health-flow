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
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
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

  it("asks for a JSON object so the model cannot wrap or pad its answer", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(chatResponse('{"intent":"answer","updates":[]}'));
    vi.stubGlobal("fetch", fetchMock);

    await new GroqLlmProvider(config).extract(request());

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.response_format).toEqual({ type: "json_object" });
  });

  it("caps reasoning on gpt-oss models, where reasoning tokens are most of the latency", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(chatResponse('{"intent":"answer","updates":[]}'));
    vi.stubGlobal("fetch", fetchMock);

    await new GroqLlmProvider({ ...config, model: "openai/gpt-oss-120b" }).extract(
      request(),
    );

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.reasoning_effort).toBe("low");
  });

  it("lets gpt-oss think longer over the first description, which decides what is asked", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(chatResponse('{"intent":"answer","updates":[]}'));
    vi.stubGlobal("fetch", fetchMock);

    await new GroqLlmProvider({ ...config, model: "openai/gpt-oss-120b" }).extract({
      ...request(),
      task: "extract_all",
    });

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.reasoning_effort).toBe("medium");
  });

  it("does not send reasoning_effort to models that reject it", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(chatResponse('{"intent":"answer","updates":[]}'));
    vi.stubGlobal("fetch", fetchMock);

    await new GroqLlmProvider(config).extract(request());

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).not.toHaveProperty("reasoning_effort");
  });

  it("gives up after 8 s by default so the failover provider starts sooner", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          (_url: string, init: { signal: AbortSignal }) =>
            new Promise((_resolve, reject) => {
              init.signal.addEventListener("abort", () => reject(new Error("aborted")));
            }),
        ),
      );
      let settled = false;
      const outcome = new GroqLlmProvider(config).extract(request()).then(
        () => "resolved",
        (error: Error) => error.message,
      );
      void outcome.then(() => (settled = true));
      await vi.advanceTimersByTimeAsync(7_999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(await outcome).toBe("aborted");
    } finally {
      vi.useRealTimers();
    }
  });

  it("passes on whether the question was answered, and leaves it open when unclear", async () => {
    const read = async (reply: string) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(chatResponse(reply)));
      return new GroqLlmProvider(config).extract(request());
    };
    expect(await read('{"intent":"answer","answered":false,"updates":[]}')).toEqual({
      intent: "answer",
      answered: false,
      updates: [],
    });
    for (const reply of [
      '{"intent":"answer","updates":[]}',
      '{"intent":"answer","answered":"maybe","updates":[]}',
    ]) {
      expect(await read(reply), reply).toEqual({ intent: "answer", updates: [] });
    }
  });

  it("parses JSON wrapped in a code fence", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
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
      createLlmProvider({
        ...process.env,
        LLM_PROVIDER: "groq",
        GROQ_API_KEY: undefined,
      }),
    ).toThrow(/GROQ_API_KEY/);
  });
});
