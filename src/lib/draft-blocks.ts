import { lineNeedsEnglish, needsEnglish, type English } from "@/lib/english";
import type { ReportContent, ReportEntry } from "@/lib/server/reports";
import {
  getSlot,
  termsAdded,
  type Locale,
  type SlotKey,
} from "@/packages/clinical-protocol";

/** For a doctor: what a text in the patient's language says in English. */
export interface InEnglish {
  /** Null while it was not translated. */
  text: string | null;
  /** Illnesses and medicines that the English names and the text may not. */
  adds: string[];
}

export interface SummaryLine {
  slot: SlotKey;
  label: string;
  text: string;
  /** For a doctor: the patient's own words, when they differ from `text`. */
  words: string | null;
  /** Null when the line itself is in English, and for a patient. */
  english: InEnglish | null;
  /** False when the supporting words could not be confirmed. */
  confirmed: boolean;
}

/** A stretch of the patient's own words; `used` when a line of the summary rests on it. */
export interface WordPart {
  text: string;
  used: boolean;
}

export interface DraftBlocks {
  /** Block 1: the main complaint. */
  complaint: SummaryLine | null;
  /** Block 2: what was asked and answered. */
  answers: SummaryLine[];
  /** What was not mentioned, listed so its absence is visible rather than hidden. */
  missing: { slot: SlotKey; label: string }[];
  /** For a doctor: missing because nobody asked, which must not be read as "none". */
  notAsked: { slot: SlotKey; label: string }[];
  /** Block 3: everything the patient said, unchanged, one entry for each time they spoke. */
  words: WordPart[][];
  /** The English of each entry of `words`; null as for a line. */
  wordsInEnglish: (InEnglish | null)[];
  /** For a doctor: something is not in English yet. */
  untranslated: boolean;
}

const WORD_CHARACTER = /[\p{L}\p{M}\p{N}]/u;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Where the quote stands in the text as whole words, whatever its case and spacing. */
function placeOf(quote: string, text: string): [number, number] | null {
  if (!quote.trim()) return null;
  const words = quote
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  // Not matchAll: older phones do not have it.
  const pattern = new RegExp(words, "giu");
  for (let hit = pattern.exec(text); hit; hit = pattern.exec(text)) {
    const end = hit.index + hit[0].length;
    const insideWord = [text[hit.index - 1], text[end]].some(
      (next) => next !== undefined && WORD_CHARACTER.test(next),
    );
    if (!insideWord) return [hit.index, end];
  }
  return null;
}

/** The patient's words, cut where a quoted part begins and ends. */
function markedWords(texts: string[], quotes: string[]): WordPart[][] {
  const places = texts.map((): [number, number][] => []);
  for (const quote of quotes) {
    // "No" belongs to the answer that was only "No", not to the first "no" said.
    const whole = texts.findIndex((text) => same(text, quote));
    for (const index of whole < 0 ? texts.keys() : [whole]) {
      const place = placeOf(quote, texts[index]!);
      if (!place) continue;
      places[index]!.push(place);
      break;
    }
  }
  return texts.map((text, index) => {
    const parts: WordPart[] = [];
    let done = 0;
    for (const [start, end] of places[index]!.sort((a, b) => a[0] - b[0])) {
      if (end <= done) continue;
      const last = parts.at(-1);
      if (last?.used && start <= done) {
        last.text += text.slice(done, end);
      } else {
        if (start > done) parts.push({ text: text.slice(done, start), used: false });
        parts.push({ text: text.slice(start, end), used: true });
      }
      done = end;
    }
    if (done < text.length) parts.push({ text: text.slice(done), used: false });
    return parts;
  });
}

/** The report with lines the patient rewrote but has not sent. An empty text clears one. */
export function withChanges(
  content: ReportContent,
  changes: Partial<Record<SlotKey, string>>,
): ReportContent {
  const items = content.items.map((item): ReportEntry => {
    const text = changes[item.slot]?.trim();
    if (text === undefined) return item;
    return {
      ...(item.asked === false && { asked: false }),
      slot: item.slot,
      value: text || null,
      quote: null,
      status: text ? "provided" : "not_provided",
      verified: Boolean(text),
      by: "patient",
    };
  });
  return { ...content, items };
}

/** What a line of the report answers: for a doctor's own question, that question. */
export const lineLabel = (content: ReportContent, slot: SlotKey, locale: Locale) =>
  content.questionTexts?.[slot]?.[locale] ?? getSlot(slot)?.label[locale] ?? slot;

/**
 * A report as its reader sees it, the main complaint first. Everything shown is
 * something the patient said or a person wrote: the blocks only arrange it, so they
 * cannot name a condition, a medicine or a treatment the patient did not. Patients
 * read their own words; a doctor reads the English and has those words under it. A
 * translation is only ever shown as one, and never becomes a line of the report.
 */
export function draftBlocks(
  content: ReportContent,
  locale: Locale,
  viewer: "patient" | "doctor" = "patient",
  english: English = {},
): DraftBlocks {
  const forDoctor = viewer === "doctor";
  const labelOf = (slot: SlotKey) => lineLabel(content, slot, locale);
  const inEnglish = (text: string, needed: boolean): InEnglish | null => {
    if (!forDoctor || !needed) return null;
    const made = Object.hasOwn(english, text) ? english[text]! : null;
    if (made === null) return { text: null, adds: [] };
    return same(made, text) ? null : { text: made, adds: termsAdded(made, text) };
  };
  const lineOf = (item: ReportEntry): SummaryLine => {
    const value = item.value!;
    // A score keeps its "/ 10", which the patient's own words seldom have.
    const own = getSlot(item.slot)?.kind === "scale" ? value : (item.quote ?? value);
    const made = inEnglish(value, lineNeedsEnglish(item, content.locale));
    const text = made?.text ?? value;
    // A line the patient rewrote has no quote: the line itself is what they wrote.
    const words = item.quote ?? (made?.text ? value : null);
    return {
      slot: item.slot,
      label: labelOf(item.slot),
      text: forDoctor ? text : own,
      words: forDoctor && words && !same(words, text) ? words : null,
      english: made,
      confirmed: item.verified,
    };
  };

  const given = content.items.filter((item) => item.status === "provided" && item.value);
  const complaint = given.find((item) => item.slot === "chief_complaint");
  const unasked = (item: ReportEntry) => forDoctor && item.asked === false;
  const missing = content.items.filter((item) => !given.includes(item));
  const named = (item: ReportEntry) => ({ slot: item.slot, label: labelOf(item.slot) });
  const first = complaint ? lineOf(complaint) : null;
  const answers = given.filter((item) => item !== complaint).map(lineOf);
  const wordsInEnglish = content.originalWords.map((text) =>
    inEnglish(text, needsEnglish(text, content.locale)),
  );
  return {
    complaint: first,
    answers,
    missing: missing.filter((item) => !unasked(item)).map(named),
    notAsked: missing.filter(unasked).map(named),
    words: markedWords(
      content.originalWords,
      given.flatMap((item) => item.quote ?? []),
    ),
    wordsInEnglish,
    untranslated: [
      first?.english,
      ...answers.map((line) => line.english),
      ...wordsInEnglish,
    ].some((made) => made?.text === null),
  };
}
