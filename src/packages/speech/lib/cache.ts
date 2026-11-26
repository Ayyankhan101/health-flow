import type { Locale } from "@/packages/clinical-protocol";
import type { SpeakResult, SpeechProvider } from "./types";

interface SynthesisArgs {
  text: string;
  locale: Locale;
}

/**
 * In-memory cache for synthesized speech. Only approved question copy is ever
 * synthesized (the TTS route enforces that), so entries hold no patient data and
 * every patient hearing the same question in the same language shares one
 * vendor call. It keeps the in-flight promise, so simultaneous requests for the
 * same question also share one call. Failures are never kept.
 */
export function createSynthesisCache(options: { maxEntries: number }) {
  // A Map iterates in insertion order, so the first key is the least recently
  // used one as long as hits re-insert their key.
  const entries = new Map<string, Promise<SpeakResult>>();

  return {
    synthesize(provider: SpeechProvider, args: SynthesisArgs): Promise<SpeakResult> {
      const key = JSON.stringify([provider.id, args.locale, args.text]);

      const hit = entries.get(key);
      if (hit) {
        entries.delete(key);
        entries.set(key, hit);
        return hit;
      }

      const pending = provider.synthesize(args);
      entries.set(key, pending);
      pending.catch(() => {
        if (entries.get(key) === pending) entries.delete(key);
      });

      while (entries.size > options.maxEntries) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        entries.delete(oldest);
      }

      return pending;
    },
  };
}

const shared = createSynthesisCache({ maxEntries: 200 });

/** Synthesize through the process-wide cache. */
export function synthesizeCached(
  provider: SpeechProvider,
  args: SynthesisArgs,
): Promise<SpeakResult> {
  return shared.synthesize(provider, args);
}
