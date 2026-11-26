import { describe, expect, it, vi } from "vitest";
import { createSynthesisCache } from "../index";
import type { SpeakResult, SpeechProvider } from "../index";

function providerWith(
  synthesize: SpeechProvider["synthesize"],
  id = "test",
): SpeechProvider {
  return {
    id,
    synthesize,
    createRealtimeSession: vi.fn(),
    transcribe: vi.fn(),
  };
}

const audio = (byte: number): SpeakResult => ({
  audio: new Uint8Array([byte]),
  contentType: "audio/mpeg",
});

describe("synthesis cache", () => {
  it("serves a repeated question from memory instead of calling the vendor again", async () => {
    const synthesize = vi.fn().mockResolvedValue(audio(1));
    const cache = createSynthesisCache({ maxEntries: 10 });
    const provider = providerWith(synthesize);

    const first = await cache.synthesize(provider, { text: "How long?", locale: "en" });
    const second = await cache.synthesize(provider, { text: "How long?", locale: "en" });

    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });

  it("keeps different text, locales and providers apart", async () => {
    const synthesize = vi.fn().mockResolvedValue(audio(1));
    const cache = createSynthesisCache({ maxEntries: 10 });
    const provider = providerWith(synthesize);

    await cache.synthesize(provider, { text: "How long?", locale: "en" });
    await cache.synthesize(provider, { text: "How long?", locale: "ur" });
    await cache.synthesize(provider, { text: "Any pain?", locale: "en" });
    await cache.synthesize(providerWith(synthesize, "other"), {
      text: "How long?",
      locale: "en",
    });

    expect(synthesize).toHaveBeenCalledTimes(4);
  });

  it("shares one vendor call between simultaneous requests for the same question", async () => {
    let release: (value: SpeakResult) => void = () => undefined;
    const synthesize = vi.fn(
      () => new Promise<SpeakResult>((resolve) => (release = resolve)),
    );
    const cache = createSynthesisCache({ maxEntries: 10 });
    const provider = providerWith(synthesize);

    const a = cache.synthesize(provider, { text: "How long?", locale: "en" });
    const b = cache.synthesize(provider, { text: "How long?", locale: "en" });
    release(audio(7));

    expect(await a).toEqual(await b);
    expect(synthesize).toHaveBeenCalledTimes(1);
  });

  it("does not cache a failure, so the next request retries the vendor", async () => {
    const synthesize = vi
      .fn()
      .mockRejectedValueOnce(new Error("vendor down"))
      .mockResolvedValueOnce(audio(2));
    const cache = createSynthesisCache({ maxEntries: 10 });
    const provider = providerWith(synthesize);

    await expect(
      cache.synthesize(provider, { text: "How long?", locale: "en" }),
    ).rejects.toThrow("vendor down");
    const retry = await cache.synthesize(provider, { text: "How long?", locale: "en" });

    expect(retry.audio[0]).toBe(2);
    expect(synthesize).toHaveBeenCalledTimes(2);
  });

  it("evicts the least recently used entry once full", async () => {
    const synthesize = vi.fn().mockResolvedValue(audio(1));
    const cache = createSynthesisCache({ maxEntries: 2 });
    const provider = providerWith(synthesize);

    await cache.synthesize(provider, { text: "one", locale: "en" });
    await cache.synthesize(provider, { text: "two", locale: "en" });
    await cache.synthesize(provider, { text: "one", locale: "en" }); // "two" is now oldest
    await cache.synthesize(provider, { text: "three", locale: "en" }); // evicts "two"
    expect(synthesize).toHaveBeenCalledTimes(3);

    await cache.synthesize(provider, { text: "one", locale: "en" });
    expect(synthesize).toHaveBeenCalledTimes(3);
    await cache.synthesize(provider, { text: "two", locale: "en" });
    expect(synthesize).toHaveBeenCalledTimes(4);
  });
});
