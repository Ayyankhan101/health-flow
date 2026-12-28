import { LOCALES, type Locale, type RedFlagRule, type SlotAnswer } from "./types";

/**
 * Clinician-approval status is tracked per rule. Rules with a null `reviewedBy`
 * must be reviewed before any live patient use; `tests/red-flags.test.ts` keeps
 * the version and the emergency set pinned so a rule cannot vanish silently.
 */
export const RED_FLAG_RULES: readonly RedFlagRule[] = [
  {
    id: "chest_pain",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["chest pain", "pain in my chest", "pressure in my chest", "pain in the chest"],
      ur: ["سینے میں درد", "سینے میں دباؤ"],
      roman_ur: ["seene mein dard", "seene mein dabao", "chhati mein dard"],
      ps: ["د سینې درد", "په سینه کې درد"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "breathless_at_rest",
    version: 1,
    severity: "emergency",
    keywords: {
      en: [
        "cannot breathe",
        "can't breathe",
        "cannot catch my breath",
        "severe breathlessness",
        "shortness of breath",
      ],
      ur: ["سانس نہیں آ رہی", "سانس لینے میں شدید دشواری"],
      roman_ur: ["saans nahi aa rahi", "saans lene mein shadeed dushwari"],
      ps: ["نفس نه رسیږي", "په ساه اخیستو کې سخت مشکل"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "severe_bleeding",
    version: 1,
    severity: "emergency",
    keywords: {
      en: [
        "heavy bleeding",
        "bleeding a lot",
        "severe bleeding",
        "blood is not stopping",
      ],
      ur: ["زیادہ خون بہنا", "خون رک نہیں رہا"],
      roman_ur: ["khoon bahut aa raha", "khoon ruk nahi raha", "zyada khoon"],
      ps: ["ډېره وینه", "وینه نه بندېږي"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "stroke_signs",
    version: 1,
    severity: "emergency",
    keywords: {
      en: [
        "face drooping",
        "slurred speech",
        "cannot move my arm",
        "weakness on one side",
      ],
      ur: ["منہ ٹیڑھا", "زبان لڑکھڑا", "ایک طرف کمزوری"],
      roman_ur: ["munh tedha", "zaban ladkhadana", "ek taraf kamzori"],
      ps: ["خوله کږه", "ژبه ګنګسیږي", "په یوه خوا کمزوري"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "worst_headache",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["worst headache", "worst headache of my life", "sudden severe headache"],
      ur: ["زندگی کا سب سے زیادہ سر درد", "اچانک شدید سر درد"],
      roman_ur: ["zindagi ka sab se zyada sar dard", "achanak shadeed sar dard"],
      ps: ["د ژوند تر ټولو سخت سر درد", "ناڅاپه سخت سر درد"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "suicidal_ideation",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["kill myself", "end my life", "harm myself", "better off dead", "want to die"],
      ur: ["خودکشی", "خود کو نقصان", "مر جانا چاہتا"],
      roman_ur: ["khudkushi", "khud ko nuqsan", "mar jaana chahta", "marna chahta"],
      ps: ["ځان وژنه", "ځان ته زیان", "مړ کېدل غواړم"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "seizure",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["seizure", "convulsion", "fits"],
      ur: ["دورہ", "مرگی کا دورہ"],
      roman_ur: ["daura", "mirgi ka daura"],
      ps: ["مرګۍ", "تشنج"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "pregnancy_bleeding",
    version: 1,
    severity: "emergency",
    keywords: {
      en: ["pregnant and bleeding", "bleeding during pregnancy"],
      ur: ["حمل میں خون"],
      roman_ur: ["hamal mein khoon", "pregnancy mein bleeding"],
      ps: ["په امیندوارۍ کې وینه"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "high_fever",
    version: 1,
    severity: "urgent",
    keywords: {
      en: ["104 fever", "105 fever", "very high fever", "fever of 104"],
      ur: ["تیز بخار", "بہت زیادہ بخار"],
      roman_ur: ["tez bukhar", "bohat zyada bukhar"],
      ps: ["لوړه تبه", "ډېره تبه"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
  {
    id: "persistent_vomiting",
    version: 1,
    severity: "urgent",
    keywords: {
      en: ["vomiting continuously", "cannot keep anything down", "vomiting for two days"],
      ur: ["مسلسل الٹی", "کچھ برداشت نہیں ہو رہا"],
      roman_ur: ["musalsal ulti", "kuch bardasht nahi ho raha"],
      ps: ["دوامداره کانګې", "هیڅ نه شي ساتلای"],
    },
    reviewedBy: null,
    reviewedAt: null,
  },
];

const wordSet = (...lists: string[]) => new Set(lists.join(" ").split(" "));

// Whose "no" is it? English says it anywhere before the symptom; the other languages
// next to it, mostly behind. One set for all of these, because people mix them, also
// with English symptoms ("chest pain nahi hai"). The lists were not checked by a doctor
// or a native speaker yet. When in doubt a "no" does not count, and the warning shows.
const ENGLISH_NO = ["no", "not", "never", "without", "denies"];
const NO = wordSet("nahi nahin na", "نہیں نہ", "نه نشته هیڅ");
/** "Neither ... nor". Behind a verb the same word only asks to agree: "dard hai na". */
const NOR = wordSet("na", "نہ");
const IS = wordSet("hai hain tha thi", "ہے ہیں تھا تھی", "دی ده لرم شته");
const HAPPENS = wordSet(
  "ho hota hoti hua hui raha rahi ata aata aya aaya mehsoos mahsoos",
  "ہو ہوتا ہوتی ہوا ہوئی رہا رہی آتا آیا محسوس",
  "کېږي کيږي کیږي",
);
/** What can stand between a symptom and its own "no": "dard bilkul bhi nahi". */
const SMALL = new Set([
  ...HAPPENS,
  ...wordSet(
    "to toh bhi hi bilkul koi kabhi kuch ab abhi aaj mujhe mujhko mera mere",
    "تو بھی ہی بالکل بلکل کوئی کبھی کچھ اب ابھی آج مجھے میرا میرے",
    "خو هم اوس نن کله بالکل زه ما مې زما",
  ),
]);
/** What can also follow that "no": "daura nahi para", "dard nahi sirf khansi". */
const FOLLOWS = wordSet(
  "sirf bas lagta laga para pada parta karna karta karti chahta chahti",
  "صرف بس لگتا لگا پڑا پڑتا کرنا کرتا کرتی چاہتا چاہتی",
  "لري وي",
);
/** These say that it is there: "dard nahi ho raha kam", the pain does not lessen. */
const STAYS = wordSet(
  "kam khatam theek thik band bardasht",
  "کم ختم ٹھیک بند برداشت",
  "کم ختم بند ښه",
);

/**
 * Whole words only, in every script: `\b` knows Latin letters only. Call it inside a
 * function. Phones before iOS 16.4 cannot read `(?<!`, and every page loads this file.
 */
const wholeWord = (words: string) =>
  `(?<![\\p{L}\\p{M}\\p{N}])(?:${words})(?![\\p{L}\\p{M}\\p{N}])`;

/** But, and, or: where a sentence turns, a "no" said before no longer counts. */
const TURNS = [
  ...["but", "however", "and", "or", "lekin", "magar", "aur", "ya"],
  ...["لیکن", "مگر", "اور", "یا", "مګر", "او"],
  // "I am not well I have chest pain", "I did not sleep because of chest pain".
  ...["because", "i (?:have|get|feel|am having)", "i['’](?:m having|ve got)"],
];

// Everyday words that contain a warning word: "dauran" (during) and "dauraniya"
// (duration) hold "daura", "benefits" holds "fits".
const LOOKALIKES = /\b(?:dauraa?n[a-z]*|[a-z]+fits)\b/g;

export function normalizeText(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u200c\u200d]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The Urdu word for "month" contains the one for "no", and a month of chest pain
 * must still raise the warning.
 */
function mentionsWord(haystack: string, word: string): boolean {
  return new RegExp(wholeWord(word), "u").test(haystack);
}

/** The parts of a text that a "no" can reach within. */
function clausesOf(text: string): string[] {
  // The Pashto "but" also stresses a no: "درد خو نشته", there is no pain.
  const turns = [...TURNS, `خو(?!\\s+${wholeWord("نه|نشته|هیڅ")})`].join("|");
  return text
    .split(/[\r\n]+/)
    .map(normalizeText)
    .join("\n")
    .replace(LOOKALIKES, (word) => "x".repeat(word.length))
    .split(new RegExp(`[.,;:!?،۔؟؛]+|${wholeWord(turns)}`, "gu"));
}

const wordsOf = (text: string): string[] => text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

/** "Dard bilkul nahi hai", but not "dard ruk nahi raha" or "dard nahi seh sakta". */
function deniedBehind(after: string[]): boolean {
  const at = after.findIndex((word) => !SMALL.has(word) && !IS.has(word));
  const no = after[at];
  if (no === undefined || !NO.has(no)) return false;
  const saidToBe = after.slice(0, at).some((word) => IS.has(word));
  if (saidToBe && NOR.has(no)) return false;
  // A no can be said twice: "هیڅ نشته", none at all.
  const rest = after.slice(at + 1 + Number(NO.has(after[at + 1] ?? "")));
  const next = rest[0];
  if (next === undefined) return true;
  const fits = SMALL.has(next) || IS.has(next) || (!saidToBe && FOLLOWS.has(next));
  return fits && !STAYS.has(rest.find((word) => !SMALL.has(word)) ?? "");
}

/** "Na dard hai na bukhar", "kabhi nahi hua dard", but not "bukhar nahi dard hai". */
function deniedBefore(before: string[], after: string[]): boolean {
  const verb = after.find((word) => !SMALL.has(word));
  let nor = before.length - 1;
  while (nor >= 0 && SMALL.has(before[nor]!)) nor -= 1;
  if (NOR.has(before[nor] ?? "")) {
    // Alone in the middle, "na" is a filler word: "mujhe na dard ho raha hai".
    const paired =
      before.slice(0, nor).some((word) => NOR.has(word)) ||
      after.slice(0, -1).some((word) => NOR.has(word));
    const plain = verb === undefined || IS.has(verb) || NOR.has(verb);
    return plain && (nor === 0 || paired);
  }
  // "Nahi, mujhe dard hai" answers a question, and then says that the symptom is there.
  const no = before.findIndex((word) => NO.has(word));
  const next = before[no + 1] ?? "";
  return (
    no !== -1 &&
    (HAPPENS.has(next) || IS.has(next)) &&
    before.every((word) => NO.has(word) || SMALL.has(word) || IS.has(word)) &&
    verb === undefined
  );
}

/**
 * Whether the symptom is denied where it is said. Splitting into clauses first stops
 * "no fever, but I cannot breathe" from silencing the breathing rule.
 */
function clauseIsNegated(
  clause: string,
  keywordIndex: number,
  keywordLength: number,
  locale: Locale,
): boolean {
  // Only the symptom's own line: a report has one for each answer, and a "no" to one
  // question must not silence the others.
  const before = clause.slice(0, keywordIndex).split("\n").at(-1)!;
  if (locale === "en") {
    if (ENGLISH_NO.some((word) => mentionsWord(before, word))) return true;
    // "Don't have any", but not "can't get chest pain to go away".
    const never =
      /\b(?:do|does|did|have|has|had)n['’]?t (?:have |had |get |feel |any |a )+$/;
    if (never.test(before)) return true;
  }
  // Without the end of the word that the symptom was found in, as in "daurah".
  const after = clause
    .slice(keywordIndex + keywordLength)
    .split("\n")[0]!
    .replace(/^[\p{L}\p{M}\p{N}]+/u, "");
  return deniedBehind(wordsOf(after)) || deniedBefore(wordsOf(before), wordsOf(after));
}

/**
 * Returns the first matching rule. Emergency rules win over urgent ones so a
 * patient who mentions both gets the emergency route.
 */
export function evaluateRedFlags(
  text: string,
  locale: Locale,
  answers: readonly SlotAnswer[] = [],
): RedFlagRule | null {
  const clauses = clausesOf(text);
  const ordered = [...RED_FLAG_RULES].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === "emergency" ? -1 : 1,
  );

  for (const rule of ordered) {
    const keywords = rule.keywords[locale] ?? [];
    for (const keyword of keywords) {
      const needle = normalizeText(keyword);
      if (!needle) continue;
      for (const clause of clauses) {
        // A line break can fall inside the words of a symptom.
        const line = clause.replace(/\n/g, " ");
        let index = line.indexOf(needle);
        while (index !== -1) {
          if (!clauseIsNegated(clause, index, needle.length, locale)) {
            return rule;
          }
          index = line.indexOf(needle, index + 1);
        }
      }
    }

    if (rule.slotCondition) {
      const answer = answers.find((entry) => entry.slot === rule.slotCondition?.slot);
      if (answer && answer.status === "provided") {
        const values = Array.isArray(answer.value)
          ? answer.value.map(String)
          : [String(answer.value)];
        const equals = rule.slotCondition.equals ?? [];
        const contains = rule.slotCondition.containsAny ?? [];
        if (
          values.some((value) => equals.includes(value)) ||
          values.some((value) =>
            contains.some((term) => normalizeText(value).includes(normalizeText(term))),
          )
        ) {
          return rule;
        }
      }
    }
  }

  return null;
}

/**
 * People type in whichever language comes to hand, whatever the screen is set
 * to, so every language's keywords are checked. An emergency beats an urgent hit.
 */
export function evaluateRedFlagsAnyLanguage(
  text: string,
  selected: Locale,
  answers: readonly SlotAnswer[] = [],
): RedFlagRule | null {
  let urgent: RedFlagRule | null = null;
  for (const locale of [selected, ...LOCALES.filter((entry) => entry !== selected)]) {
    const rule = evaluateRedFlags(text, locale, answers);
    if (rule?.severity === "emergency") return rule;
    urgent ??= rule;
  }
  return urgent;
}

export function emergencyRuleCount(): number {
  return RED_FLAG_RULES.filter((rule) => rule.severity === "emergency").length;
}
