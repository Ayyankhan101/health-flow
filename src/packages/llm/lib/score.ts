// The place in the list is the number. "No" and the Pashto "نه" are left out of nine:
// they also mean "no". Not checked by a native speaker.
const NUMBER_WORDS: readonly (readonly string[])[] = [
  ["zero", "sifar", "صفر"],
  ["one", "ek", "aik", "ایک", "یو"],
  ["two", "do", "دو", "دوه"],
  ["three", "teen", "tin", "تین", "درې"],
  ["four", "char", "chaar", "چار", "څلور"],
  ["five", "panch", "paanch", "پانچ", "پنځه"],
  ["six", "chay", "chhe", "chhay", "چھ", "چھے", "چھہ", "شپږ"],
  ["seven", "saat", "sat", "سات", "اووه", "اوه"],
  ["eight", "aath", "ath", "آٹھ", "اته"],
  ["nine", "nau", "نو", "نهه"],
  ["ten", "das", "dus", "دس", "لس"],
];
// "It is", in the four languages: words that do not change the number beside them.
const IT_IS = ["it", "is", "it's", "its", "hai", "ہے", "دی", "ده"];

/** One spelling for letters that keyboards and speech services write differently. */
const fold = (word: string) =>
  word
    .normalize("NFC")
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[يىې]/g, "ی")
    .replace(/[ہە]/g, "ه")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));

const VALUES = new Map(
  NUMBER_WORDS.flatMap((words, value) =>
    words.map((word) => [fold(word), value] as const),
  ),
);
const AROUND = new Set(IT_IS.map(fold));

const wordsOf = (text: string) => (text.match(/[\p{L}\p{M}\p{N}'’]+/gu) ?? []).map(fold);
const valueOf = (word: string) =>
  /^\d{1,2}$/.test(word) ? Number.parseInt(word, 10) : VALUES.get(word);

/**
 * The score from 0 to 10 that a reply consists of, in digits or as a word in any of the
 * four languages. Null when it says anything more, such as "eight days" or "7-8".
 */
export function scoreOf(reply: string): number | null {
  const words = wordsOf(reply).filter((word) => !AROUND.has(word));
  const value = words.length === 1 ? valueOf(words[0]!) : undefined;
  return value !== undefined && value <= 10 ? value : null;
}

/** Whether the patient's words hold this number, so that a model did not make it up. */
export const saysNumber = (words: string, value: unknown): boolean =>
  wordsOf(words).some((word) => valueOf(word) === Number(value));
