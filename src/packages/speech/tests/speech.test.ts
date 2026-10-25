import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FakeSpeechProvider,
  STT_LANGUAGE_CODE,
  TTS_LANGUAGE_CODE,
  ElevenLabsSpeechProvider,
  silentWav,
} from "../index";

const config = {
  apiKey: "test-key",
  voiceId: "voice-123",
  modelId: "eleven_v3",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("locale mapping", () => {
  it("maps every locale to a realtime and a synthesis language code", () => {
    expect(STT_LANGUAGE_CODE).toEqual({ en: "eng", ur: "urd", roman_ur: "urd", ps: "pus" });
    expect(TTS_LANGUAGE_CODE).toEqual({ en: "en", ur: "ur", roman_ur: "ur", ps: "ps" });
  });
});

describe("fake speech provider", () => {
  it("reports no vendor credential so the client falls back to text", async () => {
    const session = await new FakeSpeechProvider().createRealtimeSession({ locale: "ps" });
    expect(session.provider).toBe("fake");
    expect(session.token).toBeNull();
    expect(session.languageCode).toBe("pus");
  });

  it("produces a playable WAV container", async () => {
    const { audio, contentType } = await new FakeSpeechProvider().synthesize({
      text: "hello",
      locale: "en",
    });
    expect(contentType).toBe("audio/wav");
    expect(new TextDecoder().decode(audio.slice(0, 4))).toBe("RIFF");
    expect(new TextDecoder().decode(audio.slice(8, 12))).toBe("WAVE");
    expect(audio.byteLength).toBeGreaterThan(44);
  });

  it("silentWav writes a correct header length", () => {
    const wav = silentWav(100, 16_000);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint32(40, true)).toBe(wav.byteLength - 44);
  });
});

describe("ElevenLabs provider", () => {
  it("mints a single-use token and builds the realtime URL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ token: "sutkn_abc" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const session = await new ElevenLabsSpeechProvider(config).createRealtimeSession({
      locale: "ur",
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.elevenlabs.io/v1/single-use-token/realtime_scribe");
    expect(init.method).toBe("POST");
    expect(init.headers["xi-api-key"]).toBe("test-key");

    expect(session.token).toBe("sutkn_abc");
    expect(session.expiresInSeconds).toBe(900);
    const socket = new URL(session.url!);
    expect(socket.protocol).toBe("wss:");
    expect(socket.pathname).toBe("/v1/speech-to-text/realtime");
    expect(socket.searchParams.get("model_id")).toBe("scribe_v2_realtime");
    expect(socket.searchParams.get("language_code")).toBe("urd");
    expect(socket.searchParams.get("audio_format")).toBe("pcm_16000");
  });

  it("uses the Pashto code for Pashto realtime sessions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ token: "t" }), { status: 200 })),
    );
    const session = await new ElevenLabsSpeechProvider(config).createRealtimeSession({
      locale: "ps",
    });
    expect(new URL(session.url!).searchParams.get("language_code")).toBe("pus");
  });

  it("fails clearly when the token endpoint returns no token", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status: 200 })),
    );
    await expect(
      new ElevenLabsSpeechProvider(config).createRealtimeSession({ locale: "en" }),
    ).rejects.toThrow(/did not contain a token/);
  });

  it("posts synthesis with the voice in the path and the language in the body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "content-type": "audio/mpeg" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await new ElevenLabsSpeechProvider(config).synthesize({
      text: "Apni takleef batayen",
      locale: "roman_ur",
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://api.elevenlabs.io/v1/text-to-speech/voice-123?output_format=mp3_44100_128",
    );
    const body = JSON.parse(init.body);
    expect(body).toEqual({
      model_id: "eleven_v3",
      text: "Apni takleef batayen",
      language_code: "ur",
    });
    expect(result.contentType).toBe("audio/mpeg");
    expect(Array.from(result.audio)).toEqual([1, 2, 3]);
  });

  it("refuses to synthesize without a configured voice", async () => {
    const provider = new ElevenLabsSpeechProvider({ ...config, voiceId: "" });
    await expect(provider.synthesize({ text: "hi", locale: "en" })).rejects.toThrow(
      /ELEVENLABS_TTS_VOICE_ID/,
    );
  });

  it("throws on a failed synthesis so the UI can fall back to text", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("quota", { status: 429 })),
    );
    await expect(
      new ElevenLabsSpeechProvider(config).synthesize({ text: "hi", locale: "en" }),
    ).rejects.toThrow(/429/);
  });
});
