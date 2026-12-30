import type { Locale } from "./types";

/*
 * Whether a "no" in the patient's words is about the symptom, or about something else
 * near it. The rule: a "no" counts only when every word between it and the symptom, and
 * every word behind it, is known to belong to a denial. An unknown word means doubt, and
 * in doubt the warning shows. A missed emergency is worse than a needless warning.
 *
 * People mix their languages, also around English symptoms ("chest pain nahi hai"), so
 * one list serves Urdu, Roman Urdu and Pashto. The lists were not checked by a doctor or
 * a native speaker yet.
 */

const wordSet = (...lists: string[]) => new Set(lists.join(" ").split(" "));
const inAny =
  (...sets: Set<string>[]) =>
  (word: string) =>
    sets.some((set) => set.has(word));

const NO = wordSet("nahi nahin nhi na", "نہیں نہ", "نه نشته هیڅ");
/** "Neither ... nor". Behind a verb the same word only asks to agree: "dard hai na". */
const NOR = wordSet("na", "نہ", "نه");
const IS = wordSet("hai hain tha thi", "ہے ہیں تھا تھی", "دی ده لرم شته");
/** Right behind the "no" these finish the denial: "dard nahi hai". */
const IS_NOW = wordSet("hai hain", "ہے ہیں");
const HAPPENS = wordSet(
  "ho hota hoti hote hua hui hue raha rahi rahe ata aata ati aati aya aaya ayi aayi",
  "mehsoos mahsoos",
  "ہو ہوتا ہوتی ہوتے ہوا ہوئی ہوئے رہا رہی رہے آتا آتی آیا آئی محسوس",
  "کېږي کيږي کیږي شوی شوې",
);
/** More verbs of a denial: "daura nahi para", "khudkushi nahi karna chahta". */
const DOES = wordSet(
  "lagta laga para pada parta karna karta karti chahta chahti",
  "لگتا لگا پڑا پڑتا کرنا کرتا کرتی چاہتا چاہتی",
  "لري وي",
);
const STRESS = wordSet(
  "to toh bhi hi bilkul koi",
  "تو بھی ہی بالکل بلکل کوئی",
  "خو هم بالکل",
);
const SMALL = new Set([
  ...STRESS,
  ...wordSet(
    "kabhi kuch ab abhi aaj tak mujhe mujhko mera mere",
    "کبھی کچھ اب ابھی آج تک مجھے میرا میرے",
    "اوس نن کله هیڅکله زه ما مې زما یې",
  ),
]);
/** "Dard ki koi shikayat nahi": no complaint of pain. */
const ABOUT = wordSet(
  "ki ka shikayat khayal takleef masla wagaira wagera waghera",
  "کی کا شکایت خیال تکلیف مسئلہ وغیرہ",
);
const POLITE = wordSet(
  "ji jee sahab sahib sir madam yaar bhai doctor alhamdulillah allah ka shukar shukriya",
  "جی صاحب ڈاکٹر بھائی الحمدللہ اللہ کا شکر شکریہ",
  "صاحب صیب ډاکټر الحمدلله مننه",
);
/** Behind "nahi hota": to me, in my life, since childhood, at this time. */
const TRAILING = wordSet(
  "ko main mein se zindagi bachpan filhal is waqt",
  "کو میں سے زندگی بچپن فی الحال اس وقت",
);
/** These say that it is there: "dard nahi hai kam", the pain is not less. */
const STAYS = wordSet(
  "kam khatam theek thik band bardasht qabu control",
  "کم ختم ٹھیک بند برداشت قابو",
);
const AGAIN = wordSet(
  "subah shaam sham raat se phir dobara",
  "صبح شام رات سے پھر دوبارہ",
);

// Parts of patterns, for `wholeWord`.
const NOW = "ab|abhi|aaj|kal|اب|ابھی|آج|کل|اوس|نن";
/** "Earlier" and "until yesterday": what was not there then is there now. */
const EARLIER = [
  "(?:pehle|پہلے|مخکې)(?! (?:bhi|kabhi|بھی|کبھی|هم|هیڅکله))",
  "(?:kal|parson|subah|raat|shaam|sham|dopahar|کل|پرسوں|صبح|رات|شام|دوپہر) (?:tak|تک)",
].join("|");
const EVER = "kabhi|کبھی|کله|هیڅکله";
const LIKE_THIS = "(?:ais[aie]|aes[ai]|itn[aie]|ایسا|ایسی|اتنا|اتنی|داسې)";
/** Another complaint, or being well, starts a statement of its own behind the "no". */
const OTHER = [
  // Not in "khansi se hota hai": then the symptom comes with the cough.
  `(?:${[
    "khansi|khaansi|zukam|nazla|bukhar|chakkar|ulti|ghabrahat|gas",
    "jalan|thakan|thakawat|kamzori",
    "کھانسی|زکام|نزلہ|بخار|چکر|الٹی|گھبراہٹ|گیس|ټوخی|تبه",
    "جلن|تھکن|تھکاوٹ|کمزوری",
  ].join("|")})(?! (?:se|ke|ki|mein|par|سے|کے|کی|میں|پر)(?: |$))`,
  // Only with a "no" of its own: "dard hai nahi neend aati" is about the sleep.
  "(?:neend|bhook)(?= (?:bhi )?nah)|(?:نیند|بھوک)(?= (?:بھی )?نہیں)",
  "pet|sar|kamar|gala|gale|پیٹ|سر|کمر|گلا|گلے|د ګېډې|د سر",
  "(?:theek|thik) (?:hoon|hun|hu|hai|ho gay[ai])|ٹھیک (?:ہوں|ہے)|ښه یم",
].join("|");
const LITTLE = "thora|thori|thoda|thodi|halka|halki|تھوڑا|تھوڑی|ہلکا|ہلکی|لږ";
/** Symptoms that are about the amount: a little fever is no "tez bukhar". */
const MUCH = /^(?:tez|zyada|bohat|تیز|زیادہ|بہت|لوړه|ډېره)/;
/** "Chalne se hota hai": it comes with walking. "Kabhi kabhi hota hai": sometimes. */
const COMES = [
  `(?:${[
    "se|par|mein|waqt|baad|ko|hue|tab|to|toh|kabhi kabhi|kabhi kabhar",
    "سے|پر|میں|وقت|بعد|کو|ہوئے|تب|تو|کبھی کبھی|کبھی کبھار",
  ].join("|")}) (?:hot[aie]|ho jat[aie]|ہوتا|ہوتی|ہوتے|ہو جاتا|ہو جاتی)`,
  "کله کله کېږي",
].join("|");

const ENGLISH_NO = [
  "no|nor|neither|never|denies|denied",
  // "Never without pain" has it always.
  "without(?<!(?:\\b(?:no|not|never)|n['’]t)\\b[^.,;]{0,60}without)",
].join("|");
/** Not any word that ends so: "constant" and "patient" deny nothing. */
const ENGLISH_NOT = "(?:do|does|did|have|has|had|is|was|are|were)n['’]?t";
/** What can stand between an English "no" and its symptom. */
const ENGLISH_LINKS = [
  "any|a|an|have|has|had|having|got|get|getting|feel|felt|feeling|been|ever|really",
  "experienced|experiencing|suffered|suffering|from|with|of|sign|signs|symptom|symptoms",
  "history|complaint|complaints|complaining|problem|problems|known|current|more",
  "recent|recently|currently|associated|family|like|such as|other symptoms?|episodes?",
  "previous|prior|past|further|epileptic|febrile|reported|kind|type|sort|issues?",
  "suffer|experience|face|facing|notice|noticed|report|reports|reporting",
].join("|");
/** Not "appetite" or "breath": "no appetite" is a complaint, and denies nothing. */
const ENGLISH_COMPLAINTS = [
  "fever|cough|cold|flu|nausea|vomiting|headache|headaches|dizziness|diarrhea|diarrhoea",
  "constipation|sweating|weakness|numbness|tingling|pain|pains|swelling|rash|itching",
  "bleeding|blood|breathlessness|shortness of breath|breathing (?:difficulty|problems?)",
  "(?:difficulty|trouble) (?:in |with )?breathing|weight loss|loss of (?:appetite|weight)",
  "palpitations|fainting|fatigue|tiredness|chills|seizure|seizures|fits|convulsions",
  "chest|stomach|abdominal|back|joint|throat|sore|heart|attack|disease|stroke|diabetes",
  "asthma|pressure|high|heavy|severe|burning|in|on|the|one|side|feet|legs?|arms?|face",
  "facial (?:droop|drooping|weakness)|slurred speech",
].join("|");
const ENGLISH_LATER = [
  "like (?:this|that)|before (?:today|tonight|yesterday|last|this|that|now)",
  "until|till|unless|(?:this|so) (?:bad|severe|strong)",
  "improving|easing|settling|going away|getting (?:better|less)",
  "(?:only|except) (?:when|if|on|with|after|during|while|at)",
].join("|");

/**
 * Whole words only, in every script: `\b` knows Latin letters only. Call it inside a
 * function. Phones before iOS 16.4 cannot read `(?<!`, and every page loads this file.
 */
const wholeWord = (words: string) =>
  `(?<![\\p{L}\\p{M}\\p{N}])(?:${words})(?![\\p{L}\\p{M}\\p{N}])`;

/** Where a sentence turns, a "no" said before no longer counts. */
const TURNS = [
  ...["but", "however", "and", "or", "lekin", "magar", "aur", "ya"],
  ...["لیکن", "مگر", "اور", "یا", "مګر"],
  // "Nahi bas khansi hai": no, only a cough.
  ...[
    "bas",
    "bus",
    "sirf",
    "balke",
    "balki",
    "balkay",
    "بس",
    "صرف",
    "بلکہ",
    "بلکې",
    "یوازې",
  ],
  // "And nor" goes on with the same denial.
  "او(?! نه )",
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

/** For comparing two texts, whatever their case, spacing and punctuation. */
export const wordsOnly = (text: string): string =>
  normalizeText(text)
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

/** "No fever, cough or chest pain" denies all three, so each one gets its own "no". */
function repeatNo(line: string): string {
  const listed = `(?:${ENGLISH_LINKS}|${ENGLISH_COMPLAINTS})`;
  // With an Urdu verb the "or" is the Urdu "and": "no fever or chest pain hai".
  const urdu = "(?!.*\\b(?:hai|hain|ho|hota|hoti|raha|rahi)\\b)";
  const list = new RegExp(
    `\\b(?:${ENGLISH_NO}|not|${ENGLISH_NOT}) (?:(?:${listed}|or|nor),? )+(?:or|nor) (?=${listed}\\b)${urdu}`,
    "g",
  );
  return line.replace(list, (part) => part.replace(/,? (?:or|nor) |, /g, ", no "));
}

/** The parts of a text that a "no" can reach within. */
export function clausesOf(text: string): string[] {
  const turns = [
    ...TURNS,
    // The Pashto "but" also stresses a no: "درد خو نشته", there is no pain.
    `خو(?!\\s+${wholeWord("نه|نشته|هیڅ")})`,
  ].join("|");
  // "I am not well I have chest pain" is cut before "I have", and keeps these words. Not
  // "I do not think I have" or "but now I have it".
  const states =
    "(?<![\\p{L}\\p{M}\\p{N}]|think |now |today )(?=i(?: (?:have|get|feel|am having)|['’](?:m having|ve got))\\b)";
  return (
    text
      .split(/[\r\n]+/)
      .map(normalizeText)
      // "Chest pain: none"
      .map((line) => repeatNo(line.replace(/ ?: ?(?=(?:no|none|not)\b)/g, " ")))
      .join("\n")
      .replace(LOOKALIKES, (word) => "x".repeat(word.length))
      .split(new RegExp(`[.,;:!?،۔؟؛]+|${wholeWord(turns)}|${states}`, "gu"))
  );
}

const wordsOf = (text: string): string[] => text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const has = (text: string, words: string) => new RegExp(wholeWord(words), "u").test(text);
/** The text up to the first of these words. */
const upTo = (text: string, words: string) =>
  text.split(new RegExp(wholeWord(words), "u"))[0]!;

/** "Dard bilkul nahi hai", but not "dard ruk nahi raha" or "dard nahi seh sakta". */
function deniedBehind(after: string): boolean {
  const words = wordsOf(after);
  const at = words.findIndex((word) => NO.has(word));
  if (at === -1) return false;
  const between = words.slice(0, at);
  if (!between.every(inAny(SMALL, HAPPENS, ABOUT, IS))) return false;
  // Said to be there first: "hai hi nahi" is a no, "hai kabhi nahi hua" is not.
  const is = between.findIndex((word) => IS.has(word));
  const saidToBe = is !== -1;
  if (saidToBe && NOR.has(words[at]!)) return false;
  if (saidToBe && !between.slice(is).every(inAny(IS, STRESS))) return false;

  // A no can be said twice: "هیڅ نشته", none at all.
  const rest = words.slice(at + 1 + Number(NO.has(words[at + 1] ?? "")));
  if (saidToBe) return rest.every(inAny(SMALL, POLITE));
  if (has(rest.join(" "), COMES)) return false;
  if (IS_NOW.has(rest[0] ?? "")) {
    const next = rest.slice(1).find((word) => !SMALL.has(word)) ?? "";
    return !STAYS.has(next) && !has(next, LITTLE);
  }
  return rest.every(inAny(SMALL, HAPPENS, DOES, IS, POLITE, TRAILING));
}

/** "Na dard hai na bukhar", "kabhi nahi hua dard", but not "bukhar nahi dard hai". */
function deniedBefore(before: string[], after: string[]): boolean {
  const small = inAny(SMALL, HAPPENS);
  const verb = after.find((word) => !small(word));
  let nor = before.length - 1;
  while (nor >= 0 && small(before[nor]!)) nor -= 1;
  if (NOR.has(before[nor] ?? "")) {
    // Alone in the middle, "na" is a filler word: "mujhe na dard ho raha hai". And alone
    // at the start, the Pashto one is a plain "no" to the question.
    const second = after.findIndex((word) => !small(word) && !IS.has(word));
    const paired =
      before.slice(0, nor).some((word) => NOR.has(word)) ||
      (NOR.has(after[second] ?? "") && second < after.length - 1);
    const plain = verb === undefined || IS.has(verb) || NOR.has(verb);
    return plain && (paired || (nor === 0 && before[nor] !== "نه"));
  }
  // "Nahi, mujhe dard hai" answers a question, and then says that the symptom is there.
  const no = before.findIndex((word) => NO.has(word));
  return (
    no !== -1 &&
    inAny(HAPPENS, IS)(before[no + 1] ?? "") &&
    before.every(inAny(NO, SMALL, HAPPENS, IS)) &&
    verb === undefined
  );
}

/** "No chest pain", "I don't really have any", "chest pain: none". */
function deniedInEnglish(before: string, after: string): boolean {
  if (/^ (?:is |was )?(?:none|not (?:at all|there|present)) ?$/.test(after)) return true;
  // As an answer only. In "I have chest pain, no?" it asks to agree.
  if (/^ no ?$/.test(after) && before.trim() === "") return true;
  const links = `(?: (?:${ENGLISH_LINKS}))`;
  const think = `(?: think i have${links}*)`;
  // "Don't have any", but not "can't get chest pain to go away".
  const no = [
    `\\b(?:${ENGLISH_NO})${links}*`,
    `(?<!can )\\bnot(?:${think}|${links}*)`,
    `\\b${ENGLISH_NOT}(?:${think}|${links}+)`,
  ].join("|");
  return new RegExp(`(?:${no}) ?$`).test(before);
}

/** It was not there, and now it is: "nahi tha, ab hai", "nahi hota, chalne se hota hai". */
function cameBack(parts: string[]): boolean {
  const again = inAny(SMALL, HAPPENS, DOES, IS, AGAIN);
  return (
    parts.some((part) => {
      const words = wordsOf(part);
      return words.some((word, at) => {
        const since = words.slice(at + 1);
        return (
          has(word, NOW) && since.every(again) && since.some(inAny(HAPPENS, DOES, IS))
        );
      });
    }) || new RegExp(`^ (?:[^ ]+ ){0,3}(?:${COMES})`).test(parts[1] ?? "")
  );
}

/** Whether `symptom`, found at `start` in one of the clauses, is denied there. */
export function isDenied(
  clauses: readonly string[],
  index: number,
  start: number,
  symptom: string,
  locale: Locale,
): boolean {
  const clause = clauses[index]!;
  // Only the symptom's own line: a report has one for each answer, and a "no" to one
  // question must not silence the others.
  const before = clause.slice(0, start).split("\n").at(-1)!;
  const line = [clause.slice(start + symptom.length), ...clauses.slice(index + 1)]
    .join(",")
    .split("\n")[0]!
    // The end of the word that the symptom was found in, as in "daurah".
    .replace(/^[\p{L}\p{M}\p{N}]+/u, "");
  const after = line.split(",")[0]!;

  if (has(before, `(?:${EARLIER})(?!.* (?:${NOW}) )`)) return false;
  const around = `${before},${after}`;
  if (has(around, EVER) && has(around, `${LIKE_THIS}(?! (?:kuch|koi|کچھ|کوئی))`)) {
    return false;
  }
  if (locale === "en") {
    const later = `^[^,]*\\b(?:${ENGLISH_LATER})\\b|^[^,]*, ?(?:only|except) (?:when|if)\\b`;
    const comes = [
      "(?:now|today) (?:i do(?! not)|i have it|it (?:is |has )?(?:back|started|there))\\b",
      "now there is ?(?:,|$)|only sometimes ?(?:,|$)|i had it\\b",
      "only (?:walking|running|climbing|working|exercising|lying|sleeping)\\b",
      "(?:when|if) i [^,]*\\bit (?:comes|starts|happens)\\b",
      "it (?:comes|starts|happens) (?:when|if)\\b",
    ].join("|");
    if (new RegExp(`${later}|\\b(?:${comes})`).test(line)) return false;
    if (deniedInEnglish(before, after)) return true;
  }
  const own = upTo(line, MUCH.test(symptom) ? `${OTHER}|${LITTLE}` : OTHER).split(",");
  if (cameBack(own)) return false;
  return deniedBehind(own[0]!) || deniedBefore(wordsOf(before), wordsOf(after));
}
