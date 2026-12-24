import { afterEach, describe, expect, it, vi } from "vitest";
import { AnthropicLlmProvider } from "../index";

const config = { apiKey: "test-key", model: "claude-haiku-4-5" };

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

function messageResponse(text: string) {
  return new Response(JSON.stringify({ content: [{ type: "text", text }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Anthropic provider", () => {
  it("sends the documented headers and request body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      messageResponse('{"intent":"answer","updates":[{"slot":"duration","value":"two days","quote":"two days"}]}'),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new AnthropicLlmProvider(config);
    await provider.extract(request());

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(init.method).toBe("POST");
    expect(init.headers["x-api-key"]).toBe("test-key");
    expect(init.headers["anthropic-version"]).toBeTruthy();

    const body = JSON.parse(init.body);
    expect(body.model).toBe("claude-haiku-4-5");
    expect(body.max_tokens).toBeGreaterThan(0);
    // This API version answers 400 to any sampling setting, so none is sent.
    expect(body).not.toHaveProperty("temperature");
    expect(body.system).toMatch(/never diagnose/i);
    expect(JSON.parse(body.messages[0].content).patient_utterance).toBe("two days");
  });

  it("parses JSON wrapped in a code fence", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        messageResponse('```json\n{"intent":"answer","updates":[{"slot":"duration","value":"two days","quote":"two days"}]}\n```'),
      ),
    );
    const provider = new AnthropicLlmProvider(config);
    const result = await provider.extract(request());
    expect(result.updates[0]?.value).toBe("two days");
  });

  it("throws on a non-200 response so the caller can fall back", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("overloaded", { status: 529 })));
    const provider = new AnthropicLlmProvider(config);
    await expect(provider.extract(request())).rejects.toThrow(/529/);
  });

  it("throws when the model returns no text", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(messageResponse("   ")));
    const provider = new AnthropicLlmProvider(config);
    await expect(provider.extract(request())).rejects.toThrow(/no text/i);
  });

  it("throws on malformed JSON rather than trusting it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(messageResponse("sure, two days")));
    const provider = new AnthropicLlmProvider(config);
    await expect(provider.extract(request())).rejects.toThrow();
  });
});
