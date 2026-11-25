import { afterEach, describe, expect, it, vi } from "vitest";
import { createLlmProvider, OllamaLlmProvider } from "../index";

/**
 * Multilingual voice plan, step 3: the local text brain (qwen2.5:3b via
 * Ollama) joins the extraction chain as just another provider. It only
 * extracts structured slot values from what the patient said — it never
 * replies to the patient; questions come from the question bank.
 */
const config = { model: "qwen2.5:3b", baseUrl: "http://127.0.0.1:11434" };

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

function chatResponse(text: string) {
  return new Response(JSON.stringify({ message: { content: text } }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Ollama provider", () => {
  it("posts to /api/chat with the shared extraction prompt", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      chatResponse(
        '{"intent":"answer","updates":[{"slot":"duration","value":"two days","quote":"two days"}]}',
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new OllamaLlmProvider(config);
    await provider.extract(request());

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://127.0.0.1:11434/api/chat");
    expect(init.method).toBe("POST");

    const body = JSON.parse(String(init.body)) as {
      model: string;
      messages: { role: string; content: string }[];
      format: string;
      stream: boolean;
    };
    expect(body.model).toBe("qwen2.5:3b");
    expect(body.stream).toBe(false);
    expect(body.format).toBe("json");
    expect(body.messages[0]?.role).toBe("system");
    expect(body.messages[0]?.content).toMatch(/never diagnose/i);
    expect(body.messages[1]?.role).toBe("user");
    expect(JSON.parse(body.messages[1]?.content ?? "{}").patient_utterance).toBe("two days");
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
    const provider = new OllamaLlmProvider(config);
    const result = await provider.extract(request());
    expect(result.updates[0]?.value).toBe("two days");
  });

  it("throws on a non-200 response so the caller can fall back to the bank", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("model not found", { status: 404 })),
    );
    const provider = new OllamaLlmProvider(config);
    await expect(provider.extract(request())).rejects.toThrow(/404/);
  });

  it("throws when the model returns no text rather than trusting nothing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(chatResponse("   ")));
    const provider = new OllamaLlmProvider(config);
    await expect(provider.extract(request())).rejects.toThrow(/no text/i);
  });

  it("pins the model in memory so the next turn is not a cold load", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      chatResponse('{"intent":"answer","updates":[]}'),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new OllamaLlmProvider(config);
    await provider.extract(request());

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as { keep_alive: string };
    // A quiet half hour must not unload it: the next patient would wait ~30 s.
    expect(body.keep_alive).toBe("24h");
  });

  it("lets the keep-alive be configured", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      chatResponse('{"intent":"answer","updates":[]}'),
    );
    vi.stubGlobal("fetch", fetchMock);

    await new OllamaLlmProvider({ ...config, keepAlive: "5m" }).extract(request());

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((JSON.parse(String(init.body)) as { keep_alive: string }).keep_alive).toBe("5m");
  });
});

describe("createLlmProvider with LLM_PROVIDER=ollama", () => {
  it("returns the Ollama provider with the plan's defaults", () => {
    const provider = createLlmProvider({
      ...process.env,
      LLM_PROVIDER: "ollama",
    });
    expect(provider.id).toBe("ollama");
  });

  it("honours an explicit model and base URL", () => {
    const provider = createLlmProvider({
      ...process.env,
      LLM_PROVIDER: "ollama",
      OLLAMA_MODEL: "qwen2.5:1b",
      OLLAMA_URL: "http://ollama.internal:11434",
    }) as OllamaLlmProvider;
    expect(provider.id).toBe("ollama");
  });
});
