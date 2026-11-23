import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createSpeechProvider,
  FakeSpeechProvider,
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

describe("provider selection", () => {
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

  it("stays fake when nothing is configured", () => {
    expect(createSpeechProvider({}).id).toBe("fake");
  });
});
