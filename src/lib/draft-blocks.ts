import type { ReportContent } from "@/lib/server/reports";
import {
  SECTIONS,
  SECTION_LABELS,
  getSlot,
  type Locale,
  type Section,
  type SlotKey,
} from "@/packages/clinical-protocol";

export interface KeyPoint {
  slot: SlotKey;
  label: string;
  value: string;
}

export interface DetailPoint extends KeyPoint {
  /** The patient's own words behind the value; null once a person rewrote it. */
  quote: string | null;
  /** False when the supporting words could not be confirmed. */
  confirmed: boolean;
  /** The whole sentence of the patient's words that holds the quote; null when none does. */
  context: string | null;
}

export interface DraftBlocks {
  /** Block 1: what the patient said, exactly as they said it. */
  words: string[];
  /** Block 2: only the points the patient actually reported. */
  keyPoints: KeyPoint[];
  /** Block 3: the same points by section, each beside the words that support it. */
  details: { section: Section; heading: string; points: DetailPoint[] }[];
  /** What was not mentioned, listed so its absence is visible rather than hidden. */
  missing: { slot: SlotKey; label: string }[];
}

/** The sentence of the patient's own words that contains the quote, copied unchanged. */
function sentenceAround(words: string[], quote: string | null): string | null {
  if (!quote) return null;
  const needle = quote.trim().toLowerCase();
  if (!needle) return null;
  for (const text of words) {
    const sentences = text.match(/[^.!?؟۔\n]+[.!?؟۔]?/g) ?? [];
    const hit = sentences.find((sentence) => sentence.toLowerCase().includes(needle));
    if (hit) return hit.trim();
  }
  return null;
}

/**
 * The AI draft as three blocks. Everything shown is something the patient said or
 * wrote: the second and third blocks only arrange it, so they cannot name a
 * condition, a medicine or a treatment the patient did not.
 */
export function draftBlocks(content: ReportContent, locale: Locale): DraftBlocks {
  const labelOf = (slot: SlotKey) => getSlot(slot)?.label[locale] ?? slot;
  const provided = content.items.filter(
    (item) => item.status === "provided" && item.value,
  );

  const keyPoints = provided.map((item) => ({
    slot: item.slot,
    label: labelOf(item.slot),
    value: item.value!,
  }));

  const details = SECTIONS.flatMap((section) => {
    const points = provided
      .filter((item) => getSlot(item.slot)?.section === section)
      .map((item) => ({
        slot: item.slot,
        label: labelOf(item.slot),
        value: item.value!,
        quote: item.quote,
        confirmed: item.verified,
        context: sentenceAround(content.originalWords, item.quote),
      }));
    return points.length > 0
      ? [{ section, heading: SECTION_LABELS[section][locale], points }]
      : [];
  });

  const missing = content.items
    .filter((item) => item.status !== "provided" || !item.value)
    .map((item) => ({ slot: item.slot, label: labelOf(item.slot) }));

  return { words: content.originalWords, keyPoints, details, missing };
}
