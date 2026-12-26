import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AzureSpeechProvider,
  createSpeechProvider,
  ElevenLabsSpeechProvider,
  FakeSpeechProvider,
  GroqSpeechProvider,
  LocalMmsSpeechProvider,
} from "../index";

/**
 * Multilingual voice plan integration: the interview's clip path asks the
 * provider to turn a recorded answer into text with automatic language
 * detection (eng / urd / pus). The local sidecar does the real work; the
 * fake keeps dev and CI deterministic.
 */
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fake transcription", () => {
  it("returns a canned transcript and a supported language code", async () => {
    const result = await new FakeSpeechProvider().transcribe({
      audio: new Uint8Array([1, 2, 3]),
      contentType: "audio/webm",
    });
    expect(result.languageCode).toBe("eng");
    expect(result.text.trim().length).toBeGreaterThan(0);
  });
});

describe("local sidecar provider", () => {
  it("posts the clip as base64 and reads the sidecar's answer", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ language: "pus", text: "زه نیمه لرسم" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new LocalMmsSpeechProvider({ baseUrl: "http://127.0.0.1:8090" });
    const result = await provider.transcribe({
      audio: new Uint8Array([1, 2, 3]),
      contentType: "audio/webm",
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://127.0.0.1:8090/transcribe");
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body)) as {
      audio_base_64: string;
      content_type: string;
    };
    expect(body.content_type).toBe("audio/webm");
    expect(typeof body.audio_base_64).toBe("string");
    expect(body.audio_base_64.length).toBeGreaterThan(0);
    expect(result).toEqual({ languageCode: "pus", text: "زه نیمه لرسم" });
  });

  it.each([
    ["http://127.0.0.1:8090/", "http://127.0.0.1:8090/transcribe"],
    ["https://voice.internal", "https://voice.internal/transcribe"],
    ["https://app.example/_svc/voice", "https://app.example/_svc/voice/transcribe"],
    ["https://app.example/_svc/voice/", "https://app.example/_svc/voice/transcribe"],
  ])("builds the sidecar address from %s", async (baseUrl, expected) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ language: "eng", text: "hello" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await new LocalMmsSpeechProvider({ baseUrl }).transcribe({
      audio: new Uint8Array([1]),
      contentType: "audio/webm",
    });

    expect(String(fetchMock.mock.calls[0]![0])).toBe(expected);
  });

  it("sends the patient's chosen language as a hint so the sidecar can skip detection", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ language: "urd", text: "سر میں درد ہے" }), {
          status: 200,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new LocalMmsSpeechProvider({ baseUrl: "http://127.0.0.1:8090" });
    await provider.transcribe({
      audio: new Uint8Array([1]),
      contentType: "audio/webm",
      language: "urd",
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ language: "urd" });
  });

  it("omits the language field when no hint is given", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ language: "eng", text: "hello" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await new LocalMmsSpeechProvider({ baseUrl: "http://127.0.0.1:8090" }).transcribe({
      audio: new Uint8Array([1]),
      contentType: "audio/webm",
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).not.toHaveProperty("language");
  });

  it("allows a cold CPU model enough time before it gives up", async () => {
    const provider = new LocalMmsSpeechProvider({ baseUrl: "http://127.0.0.1:8090" });
    // Cold weights on a small CPU box take close to a minute on the first clip.
    expect(
      (provider as unknown as { timeoutMs: number }).timeoutMs,
    ).toBeGreaterThanOrEqual(90_000);
  });

  it("throws when the sidecar refuses, so the route can answer with a code", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("boom", { status: 500 })),
    );
    const provider = new LocalMmsSpeechProvider({ baseUrl: "http://127.0.0.1:8090" });
    await expect(
      provider.transcribe({ audio: new Uint8Array([1]), contentType: "audio/webm" }),
    ).rejects.toThrow();
  });
});

describe("ElevenLabs provider", () => {
  async function sentForm(language?: string) {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ language_code: "pus", text: "زه" }), {
          status: 200,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    await new ElevenLabsSpeechProvider({ apiKey: "test-key" }).transcribe({
      audio: new Uint8Array([1]),
      contentType: "audio/webm",
      language,
    });
    return (fetchMock.mock.calls[0] as [string, RequestInit])[1].body as FormData;
  }

  it("tells the vendor the patient's chosen language, on the current model", async () => {
    const form = await sentForm("pus");
    expect(form.get("language_code")).toBe("pus");
    expect(form.get("model_id")).toBe("scribe_v3");
  });

  it("lets the vendor detect the language when none is given", async () => {
    expect((await sentForm()).has("language_code")).toBe(false);
  });
});

describe("Groq provider", () => {
  async function sent(language?: string, contentType = "audio/webm") {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ language: "Urdu", text: " سر " }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new GroqSpeechProvider({ apiKey: "test-key" }).transcribe({
      audio: new Uint8Array([1]),
      contentType,
      language,
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    return { url, form: init.body as FormData, result };
  }

  it("sends the two-letter code Groq expects for the patient's language", async () => {
    const { url, form, result } = await sent("pus");
    expect(url).toBe("https://api.groq.com/openai/v1/audio/transcriptions");
    expect(form.get("model")).toBe("whisper-large-v3");
    expect(form.get("language")).toBe("ps");
    expect(result).toEqual({ languageCode: "pus", text: "سر" });
  });

  it.each([
    ["audio/webm", "answer.webm"],
    ["audio/mp4", "answer.mp4"],
    ["audio/ogg", "answer.ogg"],
    ["audio/mpeg", "answer.mp3"],
    ["audio/x-m4a", "answer.m4a"],
  ])("names a %s clip so Groq can tell its format", async (type, name) => {
    const { form } = await sent("eng", type);
    expect((form.get("file") as File).name).toBe(name);
  });

  it("is chosen by the hosted settings, and needs its key", () => {
    expect(createSpeechProvider({ SPEECH_PROVIDER: "groq", GROQ_API_KEY: "k\n" }).id).toBe("groq");
    expect(() => createSpeechProvider({ SPEECH_PROVIDER: "groq" })).toThrow();
  });
});

describe("Azure provider", () => {
  const ENDPOINT = "https://eastus.api.cognitive.microsoft.com";

  async function sent({
    language,
    endpoint = ENDPOINT,
    payload = { combinedPhrases: [{ text: " زه " }] },
    status = 200,
  }: {
    language?: string;
    endpoint?: string;
    payload?: unknown;
    status?: number;
  } = {}) {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(payload), { status }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await new AzureSpeechProvider({
      apiKey: "test-key",
      endpoint,
    }).transcribe({ audio: new Uint8Array([1]), contentType: "audio/webm", language });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const form = init.body as FormData;
    return {
      url,
      headers: new Headers(init.headers),
      clip: form.get("audio") as File,
      definition: JSON.parse(String(form.get("definition"))) as unknown,
      result,
    };
  }

  it.each([ENDPOINT, `${ENDPOINT}/`, `${ENDPOINT}/sts/v1.0/issuetoken`])(
    "posts to the transcription address when the setting is %s",
    async (endpoint) => {
      expect((await sent({ endpoint })).url).toBe(
        `${ENDPOINT}/speechtotext/transcriptions:transcribe?api-version=2025-10-15`,
      );
    },
  );

  it("sends the clip with the key, and leaves the form's own header alone", async () => {
    const { headers, clip } = await sent({ language: "pus" });
    expect(headers.get("ocp-apim-subscription-key")).toBe("test-key");
    expect(headers.has("content-type")).toBe(false);
    expect(clip.size).toBe(1);
    expect(clip.type).toBe("audio/webm");
  });

  it.each([
    ["eng", "en-IN"],
    ["urd", "ur-IN"],
    ["pus", "ps-AF"],
  ])("asks for %s as %s, with no words masked", async (language, locale) => {
    expect((await sent({ language })).definition).toEqual({
      locales: [locale],
      profanityFilterMode: "None",
    });
  });

  it("lets the vendor detect the language when none is given", async () => {
    expect((await sent()).definition).toEqual({ profanityFilterMode: "None" });
  });

  it("returns the whole text with the patient's language", async () => {
    expect((await sent({ language: "pus" })).result).toEqual({
      languageCode: "pus",
      text: "زه",
    });
  });

  it.each([[[]], [[{ text: "" }]]])(
    "reads a silent clip as empty text (%j)",
    async (combinedPhrases) => {
      const { result } = await sent({ language: "eng", payload: { combinedPhrases } });
      expect(result.text).toBe("");
    },
  );

  it("refuses an answer that has no transcript in it", async () => {
    await expect(sent({ payload: {} })).rejects.toThrow("did not contain text");
  });

  it("reports a refusal by its status, never the key", async () => {
    const error = (await sent({ status: 401, payload: { error: "denied" } }).catch(
      (reason: unknown) => reason,
    )) as Error;
    expect(error.message).toContain("401");
    expect(error.message).not.toContain("test-key");
  });

  it("is chosen by the hosted settings, and needs its key and address", () => {
    const settings = {
      SPEECH_PROVIDER: "azure",
      AZURE_SPEECH_KEY: "k",
      AZURE_SPEECH_ENDPOINT: ENDPOINT,
    };
    expect(createSpeechProvider(settings).id).toBe("azure");
    expect(() => createSpeechProvider({ ...settings, AZURE_SPEECH_KEY: " " })).toThrow(
      "AZURE_SPEECH_KEY",
    );
    expect(() =>
      createSpeechProvider({ ...settings, AZURE_SPEECH_ENDPOINT: undefined }),
    ).toThrow("AZURE_SPEECH_ENDPOINT");
  });

  it("sends the key without the stray line break of a pasted setting", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ combinedPhrases: [] })));
    vi.stubGlobal("fetch", fetchMock);
    await createSpeechProvider({
      SPEECH_PROVIDER: "azure",
      AZURE_SPEECH_KEY: " k\n",
      AZURE_SPEECH_ENDPOINT: ` ${ENDPOINT}/\n`,
    }).transcribe({ audio: new Uint8Array([1]), contentType: "audio/webm" });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["Ocp-Apim-Subscription-Key"]).toBe(
      "k",
    );
  });

  it.each(["eastus.api.cognitive.microsoft.com", "http://eastus.api.example", "eastus"])(
    "names the setting to fix when the address is %s",
    (endpoint) => {
      expect(() => new AzureSpeechProvider({ apiKey: "k", endpoint })).toThrow(
        "AZURE_SPEECH_ENDPOINT must start with https://",
      );
    },
  );
});

describe("provider selection", () => {
  it("refuses a name it does not know instead of returning canned words", () => {
    expect(() => createSpeechProvider({ SPEECH_PROVIDER: "azzure" })).toThrow("azzure");
  });

  it("requires a sidecar URL for the local provider", () => {
    expect(() => createSpeechProvider({ SPEECH_PROVIDER: "local" })).toThrow();
  });

  it("builds the local provider when the sidecar URL is set", () => {
    const provider = createSpeechProvider({
      SPEECH_PROVIDER: "local",
      VOICE_SIDECAR_URL: "http://127.0.0.1:8090",
    });
    expect(provider.id).toBe("local");
  });

  it("ignores stray spaces around the hosted settings", () => {
    const provider = createSpeechProvider({
      SPEECH_PROVIDER: " elevenlabs\n",
      ELEVENLABS_API_KEY: "test-key\n",
    });
    expect(provider.id).toBe("elevenlabs");
  });

  it("stays fake when nothing is configured", () => {
    expect(createSpeechProvider({}).id).toBe("fake");
    expect(createSpeechProvider({ SPEECH_PROVIDER: "" }).id).toBe("fake");
    expect(createSpeechProvider({ SPEECH_PROVIDER: "fake" }).id).toBe("fake");
  });
});
