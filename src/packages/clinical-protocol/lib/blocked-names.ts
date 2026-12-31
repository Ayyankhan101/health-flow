import { wordsOnly } from "./denial";
import type { Locale } from "./types";

/**
 * The illnesses and medicines of the English word list (`guardrail.ts`) by the names they
 * have in Urdu, Roman Urdu and Pashto. A question that a doctor writes must use none.
 *
 * NOT checked by a native speaker (see `CONTENT_REVIEW`). When a name is added:
 * - It is a name, not a word for what a patient feels. Short of breath in Pashto
 *   ("ساه لنډي") and pain in half of the head stay out, although both also stand for an
 *   illness.
 * - It is found as whole words, because "دمہ" stands inside "صدمہ", a shock. So a form
 *   with another ending, like "دمے", has a place of its own.
 * - One spelling is enough where only the kind of yeh, kaf or heh, a vowel sign or a
 *   doubled letter differs.
 * - Roman Urdu has what the English list does not find already. Its spelling is free, so
 *   "tb" (then) and "dengi" (will give) stay out. Each question is checked in all four
 *   languages, and the Urdu names of those two illnesses are found.
 */
export const BLOCKED_NAMES: readonly {
  en: readonly string[];
  ur: readonly string[];
  roman_ur: readonly string[];
  ps: readonly string[];
}[] = [
  // Illnesses
  {
    en: ["cancer"],
    ur: ["کینسر", "سرطان"],
    roman_ur: ["kansar", "kensar", "sartan", "saratan"],
    ps: ["سرطان", "کینسر", "کانسر"],
  },
  {
    en: ["diabetes", "diabetic"],
    ur: ["شوگر", "ذیابیطس", "ذیابطیس", "ذیابطس"],
    roman_ur: [
      "sugar",
      "shugar",
      "shoogar",
      "ziabetes",
      "ziabetus",
      "ziabitis",
      "zayabetes",
    ],
    ps: [
      "شوګر",
      "شکر ناروغي",
      "شکرې ناروغي",
      "شکرو ناروغي",
      "شکر رنځ",
      "شکرې رنځ",
      "شکر مرض",
      "شکرې مرض",
      "ډیابېټس",
      "ډایابېټس",
      "دیابت",
      "دیابیت",
    ],
  },
  {
    en: ["typhoid"],
    ur: ["ٹائیفائیڈ", "ٹائیفائڈ", "میعادی بخار", "معیادی بخار"],
    roman_ur: ["taifaid", "taifoid", "tifaid", "tifoid", "miyadi bukhar", "miadi bukhar"],
    ps: ["محرقه", "محرقې", "ټایفایډ", "تیفوید"],
  },
  {
    en: ["malaria"],
    ur: ["ملیریا"],
    roman_ur: ["maleria", "maleriya", "malariya"],
    ps: ["ملاریا", "ملیریا"],
  },
  {
    en: ["dengue"],
    ur: ["ڈینگی", "ڈینگو"],
    roman_ur: ["dengi bukhar", "dengy", "dengu"],
    ps: ["ډینګي", "ډینګو", "ډېنګي", "ډنګي"],
  },
  {
    en: ["tuberculosis"],
    ur: ["ٹی بی", "تپ دق"],
    roman_ur: ["t b", "tap e diq", "tape diq", "tap diq"],
    ps: ["ټي بي", "نری رنځ", "نري رنځ", "توبرکلوز"],
  },
  {
    en: ["hepatitis"],
    ur: ["ہیپاٹائٹس", "ہیپاٹائیٹس", "یرقان"],
    roman_ur: ["hepatites", "hepatitus", "hepatits", "yarqan", "yarkan", "yerqan"],
    ps: ["هیپاټایټس", "هیپاتیت", "یرقان"],
  },
  {
    en: ["covid"],
    ur: ["کووڈ", "کوویڈ", "کورونا", "کرونا"],
    roman_ur: ["corona", "karona", "korona"],
    ps: ["کووېډ", "کوویډ", "کووید", "کرونا", "کورونا"],
  },
  {
    en: ["pneumonia"],
    ur: ["نمونیا", "نمونیہ", "نمونیے"],
    roman_ur: ["namonia", "namoniya", "nimonia", "nimoniya", "numonia"],
    ps: ["نمونیا", "نمونیه", "سینه بغل ناروغي"],
  },
  {
    en: ["bronchitis"],
    ur: ["برونکائٹس", "برانکائٹس"],
    roman_ur: ["bronkaitis", "bronkitis"],
    ps: ["برونشیت", "برونکایټس", "برانکایټس"],
  },
  {
    en: ["asthma"],
    ur: ["دمہ", "دمے", "استھما", "ایستھما"],
    roman_ur: ["dama", "dame ki", "damay", "astma", "asthama"],
    ps: ["استما", "ازما"],
  },
  {
    en: ["heart attack", "myocardial infarction"],
    ur: ["دل کا دورہ", "دل کے دورے", "دل کے دورہ", "ہارٹ اٹیک"],
    roman_ur: [
      "dil ka daura",
      "dil ka dora",
      "dil ke daure",
      "dil ke dore",
      "hart attack",
    ],
    ps: ["زړه حمله", "زړه حملې", "قلبي حمله", "زړه دوره", "هارټ اټیک"],
  },
  {
    en: ["stroke"],
    ur: ["فالج", "اسٹروک", "سٹروک"],
    roman_ur: ["falij", "falig", "falaj"],
    ps: ["فالج", "ګوزڼ", "سکته", "سټروک"],
  },
  {
    en: ["migraine"],
    ur: ["مائیگرین", "میگرین", "درد شقیقہ", "شقیقہ"],
    roman_ur: ["migrane", "migrain", "maigrain", "shaqiqa"],
    ps: ["مایګرین", "میګرین", "میګرېن"],
  },
  {
    en: ["depression", "depressed"],
    ur: ["ڈپریشن", "ڈیپریشن"],
    roman_ur: ["dipreshan", "depreshan", "dipression"],
    ps: ["ډپرېشن", "ډیپرېشن", "ژور خپګان"],
  },
  {
    en: ["anxiety disorder"],
    ur: ["اینگزائٹی ڈس آرڈر", "اینزائٹی ڈس آرڈر"],
    roman_ur: ["anxiety ki bimari", "anxiety ka marz"],
    ps: ["اضطراب ناروغي", "انزایټي ډس آرډر"],
  },
  {
    en: ["bipolar"],
    ur: ["بائی پولر", "بائپولر"],
    roman_ur: ["bai polar", "baipolar"],
    ps: ["بای پولر", "بایپولر", "دوه قطبي"],
  },
  {
    en: ["schizophrenia"],
    ur: ["شیزوفرینیا", "شیزوفرنیا"],
    roman_ur: ["shizophrenia", "shizofrenia", "schizofrenia"],
    ps: ["شیزوفرینیا", "شیزوفرنیا", "شیزوفرني"],
  },
  {
    en: ["epilepsy"],
    ur: ["مرگی"],
    roman_ur: ["mirgi", "mirgee", "mirghi"],
    ps: ["میرګي", "اپیلپسي", "ایپیلیپسي"],
  },
  {
    en: ["kidney failure"],
    ur: ["گردے فیل", "گردہ فیل", "گردوں کی ناکامی"],
    roman_ur: ["gurde fail", "gurday fail", "gurda fail"],
    ps: ["پښتورګي فیل", "پښتورګو ناکامي", "بډوډي فیل"],
  },
  {
    en: ["liver failure"],
    ur: ["جگر فیل", "جگر کی ناکامی"],
    roman_ur: ["jigar fail", "jigar ka fail"],
    ps: ["ځیګر فیل", "ځیګر ناکامي", "ینې ناکامي"],
  },
  {
    en: ["anemia", "anaemia"],
    ur: ["خون کی کمی", "انیمیا", "اینیمیا"],
    roman_ur: ["khoon ki kami", "khun ki kami", "animia"],
    ps: ["وینې کموالی", "وینې کمښت", "کم خوني", "کمخوني", "انیمیا"],
  },
  {
    en: ["thyroid"],
    ur: ["تھائیرائیڈ", "تھائیرائڈ", "تھائی رائیڈ"],
    roman_ur: ["thairaid", "thairoid", "thyraid", "tyroid"],
    ps: ["تایرایډ", "تایروید", "تیرویید", "تهایرایډ"],
  },
  {
    en: ["ulcer"],
    ur: ["السر", "معدے کا زخم"],
    roman_ur: ["alsar", "ulsar"],
    ps: ["السر", "معدې زخم", "معدې ټپ"],
  },
  {
    en: ["appendicitis"],
    ur: ["اپینڈیسائٹس", "اپینڈسائٹس"],
    roman_ur: ["apendicitis", "appendisitis", "apendisitis"],
    ps: ["اپنډیسایټس", "اپینډیسایټس", "اپاندیسیت"],
  },
  {
    en: ["infection"],
    ur: ["انفیکشن"],
    roman_ur: ["infekshan", "infekshun", "infaction"],
    ps: ["انفیکشن", "عفونت", "انتان"],
  },

  // Medicines
  {
    en: ["paracetamol"],
    ur: ["پیراسیٹامول", "پیراسٹامول", "پیراسیٹمول"],
    roman_ur: ["parasitamol", "paracitamol", "perasitamol"],
    ps: ["پاراسیټامول", "پیراسیټامول", "پراسیټامول"],
  },
  {
    en: ["panadol"],
    ur: ["پیناڈول", "پینا ڈول", "پیناڈال"],
    roman_ur: ["penadol", "pinadol", "panadole"],
    ps: ["پیناډول", "پناډول"],
  },
  {
    en: ["calpol"],
    ur: ["کالپول", "کیلپول"],
    roman_ur: ["kalpol", "kelpol"],
    ps: ["کالپول", "کلپول"],
  },
  {
    en: ["ibuprofen"],
    ur: ["آئبوپروفین", "آئی بوپروفین", "ایبوپروفین"],
    roman_ur: ["ibuprofin", "aibuprofen", "ibrufen"],
    ps: ["ایبوپروفین", "ایبوپروفن"],
  },
  {
    en: ["brufen"],
    ur: ["بروفین", "بروفن"],
    roman_ur: ["brufin", "brofen", "bruffin"],
    ps: ["بروفین", "بروفن"],
  },
  {
    en: ["aspirin"],
    ur: ["اسپرین", "ایسپرین"],
    roman_ur: ["asprin", "aspreen"],
    ps: ["اسپرین", "اسپېرین"],
  },
  {
    en: ["disprin"],
    ur: ["ڈسپرین", "ڈسپرن"],
    roman_ur: ["dispreen", "desprin"],
    ps: ["ډسپرین", "ډیسپرین"],
  },
  {
    en: ["amoxicillin"],
    ur: ["اموکسیسلین", "ایموکسیسلین", "اموکسی سلین"],
    roman_ur: ["amoxicilin", "amoxilin", "amoksicilin"],
    ps: ["اموکسیسیلین", "اموکسیسلین"],
  },
  {
    en: ["augmentin"],
    ur: ["آگمینٹن", "آگمنٹن", "اوگمینٹن"],
    roman_ur: ["agmentin", "ogmentin"],
    ps: ["اګمنټین", "اوګمنټین", "اګمینټن"],
  },
  {
    en: ["azithromycin"],
    ur: ["ازیتھرومائسین", "ایزیتھرومائسین", "ازتھرومائسین"],
    roman_ur: ["azithromicin", "azitromycin"],
    ps: ["ازیترومایسین", "ازیترومایسن"],
  },
  {
    en: ["ciprofloxacin"],
    ur: ["سپروفلوکساسین", "سیپروفلوکساسین"],
    roman_ur: ["ciprofloxacine", "siprofloxacin"],
    ps: ["سیپروفلوکساسین", "سپروفلوکساسین"],
  },
  {
    en: ["metformin"],
    ur: ["میٹفارمن", "میٹفورمن", "میٹفارمین"],
    roman_ur: ["metfarmin", "metformine"],
    ps: ["میټفارمین", "میټفورمین", "میتفورمین"],
  },
  {
    en: ["insulin"],
    ur: ["انسولین", "انسولن"],
    roman_ur: ["insolin", "insuleen"],
    ps: ["انسولین", "انسولن"],
  },
  {
    en: ["omeprazole"],
    ur: ["اومیپرازول", "اومپرازول"],
    roman_ur: ["omeprazol", "omiprazole"],
    ps: ["اومیپرازول", "امیپرازول"],
  },
  {
    en: ["cetirizine"],
    ur: ["سیٹیریزین", "سیٹریزین"],
    roman_ur: ["cetrizine", "setirizine", "citrizine"],
    ps: ["سیټیریزین", "سیتیریزین"],
  },
  {
    en: ["loratadine"],
    ur: ["لوراٹاڈین", "لوراٹیڈین"],
    roman_ur: ["loratadin", "loretadine"],
    ps: ["لوراټاډین", "لوراتادین"],
  },
  {
    en: ["prednisolone"],
    ur: ["پریڈنیسولون", "پریڈنیسولان"],
    roman_ur: ["prednisolon", "pridnisolone"],
    ps: ["پریډنیسولون", "پردنیزولون"],
  },
  {
    en: ["diazepam"],
    ur: ["ڈائزیپام", "ڈایازیپام"],
    roman_ur: ["diazipam", "daizepam"],
    ps: ["ډیازیپام", "ډایازیپام", "دیازپام"],
  },
  {
    en: ["sertraline"],
    ur: ["سرٹرالین", "سرٹرلین"],
    roman_ur: ["sertralin", "sartraline"],
    ps: ["سرټرالین", "سرترالین"],
  },
  {
    en: ["fluoxetine"],
    ur: ["فلوکسیٹین", "فلواوکسیٹین"],
    roman_ur: ["fluoxetin", "floxetine"],
    ps: ["فلوکسیټین", "فلوکستین"],
  },
  {
    en: ["risperidone"],
    ur: ["رسپیریڈون", "رسپریڈون"],
    roman_ur: ["risperidon", "resperidone"],
    ps: ["ریسپیریډون", "ریسپریدون"],
  },
  {
    en: ["antibiotic"],
    ur: ["اینٹی بائیوٹک", "اینٹی بایوٹک", "انٹی بائیوٹک", "اینٹی بائیوٹکس"],
    roman_ur: ["anti biotic", "antibaiotic", "antibiotik"],
    ps: ["انټي بیوټیک", "انټي بایوټیک", "انټي بیوټیکونه", "انتي بیوتیک"],
  },
  {
    en: ["painkiller"],
    ur: ["درد کش", "پین کلر"],
    roman_ur: ["pain killer", "dard kush", "dard kash"],
    ps: ["درد ضد", "درد کموونکي", "پین کلر"],
  },
];

// One form for letters that look alike and are typed for each other: the Arabic, Urdu and
// Pashto kinds of yeh, kaf and heh, and the Pashto letters an Urdu keyboard lacks.
const ALIKE: [RegExp, string][] = [
  [/[يىېۍ]/g, "ی"],
  [/ك/g, "ک"],
  [/[هة]/g, "ہ"],
  [/ګ/g, "گ"],
  [/ټ/g, "ٹ"],
  [/ډ/g, "ڈ"],
  [/ړ/g, "ڑ"],
  // "ٹائیفائیڈ" and "ٹائفائیڈ", "khoon" and "khon".
  [/(\p{L})\1+/gu, "$1"],
];

const plain = (text: string): string =>
  ALIKE.reduce(
    (made, [letters, one]) => made.replace(letters, one),
    // Vowel signs, hamza and madda come off their letter.
    wordsOnly(text).normalize("NFD").replace(/\p{M}/gu, ""),
  );

const NAMES = Object.fromEntries(
  (["en", "ur", "roman_ur", "ps"] as const).map((locale) => [
    locale,
    [...new Set(BLOCKED_NAMES.flatMap((row) => row[locale]).map(plain))],
  ]),
) as Record<Locale, string[]>;

/** Whether a question names an illness or a medicine in the words of its own language. */
export function namesBlocked(text: string, locale: Locale): boolean {
  const said = ` ${plain(text)} `;
  return NAMES[locale].some((name) => said.includes(` ${name} `));
}
