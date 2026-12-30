import { SPECIALTY_QUESTIONS } from "./specialty-questions";
import { OWN_SLOTS, type ChoiceOption, type SlotDefinition } from "./types";

const COURSE_OPTIONS: readonly ChoiceOption[] = [
  {
    value: "better",
    label: {
      en: "Getting better",
      ur: "بہتر ہو رہا ہے",
      roman_ur: "Behtar ho raha hai",
      ps: "ښه کیږي",
    },
  },
  {
    value: "same",
    label: {
      en: "Staying the same",
      ur: "ویسا ہی ہے",
      roman_ur: "Wesa hi hai",
      ps: "همداسې دی",
    },
  },
  {
    value: "worse",
    label: {
      en: "Getting worse",
      ur: "زیادہ خراب ہو رہا ہے",
      roman_ur: "Zyada kharab ho raha hai",
      ps: "بد کیږي",
    },
  },
  {
    value: "comes_and_goes",
    label: {
      en: "It comes and goes",
      ur: "کبھی ٹھیک کبھی خراب",
      roman_ur: "Kabhi theek kabhi kharab",
      ps: "کله ښه کله بد",
    },
  },
];

const YES_NO: readonly ChoiceOption[] = [
  {
    value: "yes",
    label: { en: "Yes", ur: "ہاں", roman_ur: "Haan", ps: "هو" },
  },
  {
    value: "no",
    label: { en: "No", ur: "نہیں", roman_ur: "Nahi", ps: "نه" },
  },
];

const GENERAL_SLOTS: readonly SlotDefinition[] = [
  {
    key: "chief_complaint",
    section: "A",
    kind: "text",
    required: true,
    label: {
      en: "Main complaint",
      ur: "بنیادی شکایت",
      roman_ur: "Bunyadi shikayat",
      ps: "اصلي شکایت",
    },
  },
  {
    key: "main_concern",
    section: "A",
    kind: "text",
    required: true,
    label: {
      en: "Main concern",
      ur: "بنیادی مسئلہ",
      roman_ur: "Bunyadi masla",
      ps: "اصلي ستونزه",
    },
  },
  {
    key: "onset",
    section: "B",
    kind: "duration",
    required: true,
    label: {
      en: "When it started",
      ur: "کب شروع ہوا",
      roman_ur: "Kab shuru hua",
      ps: "کله پیل شوه",
    },
  },
  {
    key: "duration",
    section: "B",
    kind: "duration",
    required: true,
    label: {
      en: "How long it has lasted",
      ur: "کتنا عرصہ رہا",
      roman_ur: "Kitna arsa raha",
      ps: "څومره موده",
    },
  },
  {
    key: "course",
    section: "C",
    kind: "choice",
    required: false,
    label: {
      en: "Getting better or worse",
      ur: "بہتر یا خراب ہو رہا ہے",
      roman_ur: "Behtar ya kharab ho raha hai",
      ps: "ښه یا بد کیږي",
    },
    options: COURSE_OPTIONS,
  },
  {
    key: "has_pain",
    section: "C",
    kind: "boolean",
    required: false,
    label: {
      en: "Pain",
      ur: "درد",
      roman_ur: "Dard",
      ps: "درد",
    },
    options: YES_NO,
  },
  {
    key: "severity",
    section: "C",
    kind: "scale",
    required: false,
    label: {
      en: "Severity (0–10)",
      ur: "شدت (0–10)",
      roman_ur: "Shadeed (0–10)",
      ps: "سختوالی (۰–۱۰)",
    },
  },
  {
    key: "pain_location",
    section: "C",
    kind: "text",
    required: false,
    label: {
      en: "Where it hurts",
      ur: "درد کہاں ہے",
      roman_ur: "Dard kahan hai",
      ps: "درد چیرته دی",
    },
  },
  {
    key: "associated_symptoms",
    section: "C",
    kind: "list",
    required: false,
    label: {
      en: "Other symptoms",
      ur: "دیگر علامات",
      roman_ur: "Doosri alamat",
      ps: "نورې نښې",
    },
  },
  {
    key: "sleep_hours",
    section: "C",
    kind: "text",
    required: true,
    label: {
      en: "Hours of sleep",
      ur: "نیند کے گھنٹے",
      roman_ur: "Neend ke ghante",
      ps: "د خوب ساعتونه",
    },
  },
  {
    key: "sleep_onset",
    section: "C",
    kind: "text",
    required: true,
    label: {
      en: "Falling asleep",
      ur: "نیند آنا",
      roman_ur: "Neend aana",
      ps: "خوب ورتل",
    },
  },
  {
    key: "daytime_effect",
    section: "C",
    kind: "text",
    required: false,
    label: {
      en: "Effect during the day",
      ur: "دن پر اثر",
      roman_ur: "Din par asar",
      ps: "په ورځ اثر",
    },
  },
  {
    key: "mood",
    section: "C",
    kind: "text",
    required: false,
    label: { en: "Mood", ur: "مزاج", roman_ur: "Mizaj", ps: "خوی" },
  },
  {
    key: "anxiety",
    section: "C",
    kind: "text",
    required: false,
    label: {
      en: "Worry or tension",
      ur: "بے چینی",
      roman_ur: "Bechaini",
      ps: "بې آرامي",
    },
  },
  {
    key: "appetite",
    section: "C",
    kind: "text",
    required: false,
    label: { en: "Appetite", ur: "بھوک", roman_ur: "Bhook", ps: "خوراک" },
  },
  {
    key: "current_medicines",
    section: "D",
    kind: "list",
    required: false,
    label: {
      en: "Current medicines",
      ur: "موجودہ دوائیں",
      roman_ur: "Mojooda dawiyan",
      ps: "اوسني درمل",
    },
  },
  {
    key: "allergies",
    section: "D",
    kind: "list",
    required: false,
    label: {
      en: "Allergies",
      ur: "الرجی",
      roman_ur: "Allergy",
      ps: "الرجي",
    },
  },
  {
    key: "past_conditions",
    section: "E",
    kind: "list",
    required: false,
    label: {
      en: "Past conditions",
      ur: "پہلی بیماریاں",
      roman_ur: "Pehli bimariyan",
      ps: "پخوانۍ ناروغۍ",
    },
  },
  {
    key: "prior_consultation",
    section: "E",
    kind: "text",
    required: false,
    label: {
      en: "Previous consultation",
      ur: "پہلا مشورہ",
      roman_ur: "Pehla mashwara",
      ps: "پخوانی مشوره",
    },
  },
  {
    key: "prior_treatment",
    section: "E",
    kind: "text",
    required: false,
    label: {
      en: "Previous treatment",
      ur: "پہلا علاج",
      roman_ur: "Pehla ilaj",
      ps: "پخوانۍ درملنه",
    },
  },
  {
    key: "change_since_last_visit",
    section: "C",
    kind: "text",
    required: false,
    label: {
      en: "Change since last visit",
      ur: "پچھلی ملاقات سے تبدیلی",
      roman_ur: "Pichli mulakat se tabdeeli",
      ps: "د تیرې کتنې راهیسې بدلون",
    },
  },
  {
    key: "adherence",
    section: "D",
    kind: "text",
    required: false,
    label: {
      en: "Taking medicines as advised",
      ur: "دوائیں باقاعدگی سے",
      roman_ur: "Dawaiyan baqaidagi se",
      ps: "درمل منظم",
    },
  },
  {
    key: "side_effects",
    section: "D",
    kind: "text",
    required: false,
    label: {
      en: "Side effects",
      ur: "مضر اثرات",
      roman_ur: "Muzir asraat",
      ps: "نیمګړتیاوې",
    },
  },
  {
    key: "new_symptoms",
    section: "C",
    kind: "list",
    required: false,
    label: {
      en: "New symptoms",
      ur: "نئی علامات",
      roman_ur: "Nayi alamat",
      ps: "نوې نښې",
    },
  },
  {
    key: "safety_thoughts",
    section: "F",
    kind: "text",
    required: true,
    sensitive: true,
    label: {
      en: "Safety",
      ur: "حفاظت",
      roman_ur: "Hifazat",
      ps: "خوندیتوب",
    },
  },
  {
    key: "additional_information",
    section: "F",
    kind: "text",
    required: false,
    label: {
      en: "Anything else",
      ur: "کوئی اور بات",
      roman_ur: "Koi aur baat",
      ps: "بل څه",
    },
  },
  {
    key: "questions_for_doctor",
    section: "F",
    kind: "list",
    required: false,
    label: {
      en: "Questions for the doctor",
      ur: "ڈاکٹر سے سوالات",
      roman_ur: "Doctor se sawalat",
      ps: "ډاکټر ته پوښتنې",
    },
  },
];

/** The question is the label, so an answer always reads beside what was asked. */
const SPECIALTY_SLOTS: readonly SlotDefinition[] = SPECIALTY_QUESTIONS.flatMap((set) =>
  set.questions.map((question) => ({
    key: question.key,
    section: "C" as const,
    kind: "text" as const,
    required: false,
    label: question.text,
  })),
);

/** The report carries the text of the question, which is shown in place of this label. */
const DOCTOR_SLOTS: readonly SlotDefinition[] = OWN_SLOTS.map((key) => ({
  key,
  section: "C",
  kind: "text",
  required: false,
  label: {
    en: "The doctor's question",
    ur: "ڈاکٹر کا سوال",
    roman_ur: "Doctor ka sawal",
    ps: "د ډاکټر پوښتنه",
  },
}));

const SLOTS: readonly SlotDefinition[] = [
  ...GENERAL_SLOTS,
  ...SPECIALTY_SLOTS,
  ...DOCTOR_SLOTS,
];

const BY_KEY = new Map(SLOTS.map((slot) => [slot.key, slot]));

export function getSlot(key: string): SlotDefinition | undefined {
  return BY_KEY.get(key as SlotDefinition["key"]);
}

export function allSlots(): readonly SlotDefinition[] {
  return SLOTS;
}
