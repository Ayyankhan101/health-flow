import { afterEach, describe, expect, it, vi } from "vitest";
import { createQuestionVoice, FakeQuestionVoice } from "../index";

afterEach(() => {
  vi.unstubAllGlobals();
});

const AZURE = {
  SPEECH_PROVIDER: "azure",
  AZURE_SPEECH_KEY: "test-key",
  AZURE_SPEECH_ENDPOINT: "https://eastus.api.cognitive.microsoft.com/",
};

/** Speaks through a stand-in for Azure and gives back what was sent to it. */
async function spoken(
  text: string,
  locale: "en" | "ur" | "roman_ur" | "ps" = "en",
  answer = new Response(new Uint8Array([1, 2, 3])),
) {
  const fetchMock = vi.fn().mockResolvedValue(answer);
  vi.stubGlobal("fetch", fetchMock);
  const clip = await createQuestionVoice(AZURE)!.speak({ text, locale });
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return { clip, url, headers: new Headers(init.headers), body: String(init.body) };
}

describe("Azure reading a question aloud", () => {
  it("asks the region of the listening service for an MP3", async () => {
    const { clip, url, headers } = await spoken("Since when?");
    expect(url).toBe("https://eastus.tts.speech.microsoft.com/cognitiveservices/v1");
    expect(headers.get("ocp-apim-subscription-key")).toBe("test-key");
    expect(headers.get("content-type")).toBe("application/ssml+xml");
    expect(headers.get("x-microsoft-outputformat")).toBe(
      "audio-24khz-48kbitrate-mono-mp3",
    );
    // Azure refuses a request without a program name.
    expect(headers.get("user-agent")).toBeTruthy();
    expect([...clip]).toEqual([1, 2, 3]);
  });

  it.each([
    ["en", "en-IN", "en-IN-NeerjaNeural"],
    ["ur", "ur-PK", "ur-PK-UzmaNeural"],
    ["roman_ur", "ur-PK", "ur-PK-UzmaNeural"],
    ["ps", "ps-AF", "ps-AF-LatifaNeural"],
  ] as const)("speaks %s with the voice for it", async (locale, language, voice) => {
    expect((await spoken("text", locale)).body).toBe(
      `<speak version="1.0" xml:lang="${language}"><voice name="${voice}">text</voice></speak>`,
    );
  });

  it("speaks signs instead of reading them as commands", async () => {
    const { body } = await spoken(`Pain > 5 & "bad"? </voice><voice name='x'>`);
    expect(body).toContain(
      ">Pain &gt; 5 &amp; &quot;bad&quot;? &lt;/voice&gt;&lt;voice name=&apos;x&apos;&gt;</voice>",
    );
  });

  it("reports a refusal by its status, never the key", async () => {
    const error = (await spoken("a", "en", new Response("no", { status: 401 })).catch(
      (reason: unknown) => reason,
    )) as Error;
    expect(error.message).toContain("401");
    expect(error.message).not.toContain("test-key");
  });

  it("does not pass silence off as a question", async () => {
    await expect(spoken("a", "en", new Response(null))).rejects.toThrow("no sound");
  });
});

describe("whether questions can be read aloud", () => {
  it("follows the settings of the listening service", () => {
    expect(createQuestionVoice(AZURE)?.id).toBe("azure");
    expect(createQuestionVoice({ SPEECH_PROVIDER: "fake" })?.id).toBe("fake");
  });

  it.each([
    {},
    { SPEECH_PROVIDER: "groq", GROQ_API_KEY: "k" },
    { SPEECH_PROVIDER: "azzure" },
    { ...AZURE, AZURE_SPEECH_KEY: " " },
    { ...AZURE, AZURE_SPEECH_ENDPOINT: undefined },
    { ...AZURE, AZURE_SPEECH_ENDPOINT: "eastus" },
    { ...AZURE, AZURE_SPEECH_ENDPOINT: "https://clinic.cognitiveservices.azure.com" },
    // The key must never go to an address that only looks like Azure's.
    { ...AZURE, AZURE_SPEECH_ENDPOINT: "https://a.b.api.cognitive.microsoft.com" },
    { ...AZURE, AZURE_SPEECH_ENDPOINT: "https://eastus.api.cognitive.microsoft.com.evil.test" },
  ])("is no, without an error, for %j", (env) => {
    expect(createQuestionVoice(env)).toBeNull();
  });
});

describe("the voice used in tests", () => {
  it("is a silent MP3 of a few seconds", async () => {
    const clip = await new FakeQuestionVoice().speak({ text: "a", locale: "en" });
    expect([...clip.slice(0, 2)]).toEqual([0xff, 0xf3]);
    expect(clip.length).toBeGreaterThan(10_000);
  });
});
