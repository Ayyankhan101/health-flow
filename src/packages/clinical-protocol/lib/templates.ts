import { SPECIALTY_QUESTIONS } from "./specialty-questions";
import type { QuestionDefinition, SlotKey, TemplateDefinition } from "./types";

const YES_NO = [
  {
    value: "yes",
    label: { en: "Yes", ur: "ہاں", roman_ur: "Haan", ps: "هو" },
  },
  {
    value: "no",
    label: { en: "No", ur: "نہیں", roman_ur: "Nahi", ps: "نه" },
  },
] as const;

const COURSE_CHOICES = [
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
] as const;

const GENERAL_QUESTIONS: readonly QuestionDefinition[] = [
  {
    id: "general.chief_complaint",
    slot: "chief_complaint",
    priority: 10,
    required: true,
    text: {
      en: "Please tell me in your own words what the main problem is.",
      ur: "براہِ کرم اپنی زبان میں بتائیں کہ بنیادی تکلیف کیا ہے۔",
      roman_ur: "Baraye meharbani apni zaban mein batayen ke bunyadi takleef kya hai.",
      ps: "مهرباني وکړئ په خپله ژبه ووایاست چې اصلي ستونزه څه ده.",
    },
    helper: {
      en: "You can speak or type. Take your time.",
      ur: "آپ بول سکتے ہیں یا لکھ سکتے ہیں۔ وقت لیں۔",
      roman_ur: "Aap bol sakte hain ya likh sakte hain. Waqt lein.",
      ps: "تاسو کولای شئ ووایاست یا ولیکئ. وخت واخلئ.",
    },
  },
  {
    id: "general.onset",
    slot: "onset",
    priority: 20,
    required: true,
    text: {
      en: "When did this problem start?",
      ur: "یہ تکلیف کب شروع ہوئی؟",
      roman_ur: "Ye takleef kab shuru hui?",
      ps: "دا ستونزه کله پیل شوه؟",
    },
  },
  {
    id: "general.duration",
    slot: "duration",
    priority: 30,
    required: true,
    text: {
      en: "How long has it been going on?",
      ur: "کتنے عرصے سے یہ مسئلہ ہے؟",
      roman_ur: "Kitne arse se ye masla hai?",
      ps: "څومره وخت کیږي چې دا ستونزه لرئ؟",
    },
  },
  {
    id: "general.course",
    slot: "course",
    priority: 40,
    required: false,
    choices: COURSE_CHOICES,
    text: {
      en: "Since then, is it getting better, staying the same, or getting worse?",
      ur: "اس کے بعد سے یہ بہتر ہو رہا ہے، ویسا ہی ہے یا زیادہ خراب ہو رہا ہے؟",
      roman_ur:
        "Us ke baad se ye behtar ho raha hai, wesa hi hai ya zyada kharab ho raha hai?",
      ps: "له هغې راهیسې ښه کیږي، همداسې دی که بد کیږي؟",
    },
  },
  {
    id: "general.has_pain",
    slot: "has_pain",
    priority: 50,
    required: false,
    choices: YES_NO,
    text: {
      en: "Is there any pain?",
      ur: "کیا کہیں درد ہے؟",
      roman_ur: "Kya kahin dard hai?",
      ps: "ایا چېرته درد لرئ؟",
    },
  },
  {
    id: "general.pain_location",
    slot: "pain_location",
    priority: 55,
    required: false,
    askIf: { slot: "has_pain", equals: ["yes"] },
    text: {
      en: "Where do you feel the pain?",
      ur: "درد کہاں محسوس ہوتا ہے؟",
      roman_ur: "Dard kahan mehsoos hota hai?",
      ps: "درد چیرته احساسوئ؟",
    },
  },
  {
    id: "general.severity",
    slot: "severity",
    priority: 60,
    required: false,
    text: {
      en: "On a scale of 0 to 10, how severe is it right now?",
      ur: "0 سے 10 کے پیمانے پر ابھی کتنی شدت ہے؟",
      roman_ur: "0 se 10 ke paimane par abhi kitni shadeed hai?",
      ps: "له ۰ تر ۱۰ پورې اوس څومره سخت دی؟",
    },
    helper: {
      en: "0 means no problem, 10 means the worst you can imagine.",
      ur: "0 کا مطلب کوئی تکلیف نہیں، 10 کا مطلب سب سے زیادہ تکلیف۔",
      roman_ur: "0 ka matlab koi takleef nahi, 10 ka matlab sab se zyada takleef.",
      ps: "۰ یعنې هېڅ ستونزه نشته، ۱۰ یعنې تر ټولو سخت درد.",
    },
  },
  {
    id: "general.associated_symptoms",
    slot: "associated_symptoms",
    priority: 70,
    required: false,
    text: {
      en: "Have you noticed anything else, such as fever, vomiting, dizziness or weakness?",
      ur: "کیا کوئی اور علامت محسوس ہوئی، جیسے بخار، الٹی، چکر یا کمزوری؟",
      roman_ur: "Kya koi aur alamat mehsoos hui, jaise bukhar, ulti, chakkar ya kamzori?",
      ps: "ایا نورې نښې مو لیدلې، لکه تبه، کانګې، سرګرځېدل یا کمزوري؟",
    },
  },
  {
    id: "general.current_medicines",
    slot: "current_medicines",
    priority: 80,
    required: false,
    text: {
      en: "What medicines are you taking at the moment?",
      ur: "اس وقت کون سی دوائیں لے رہے ہیں؟",
      roman_ur: "Is waqt kaunsi dawiyan le rahe hain?",
      ps: "اوس مهال کوم درمل خورئ؟",
    },
    helper: {
      en: "Include anything you take without a prescription, and say if you take none.",
      ur: "بغیر نسخے کی دوائیں بھی شامل کریں، اور اگر کوئی نہیں لیتے تو بتائیں۔",
      roman_ur:
        "Baghair nuskhe ki dawiyan bhi shamil karein, aur agar koi nahi lete to batayen.",
      ps: "هغه درمل هم شامل کړئ چې پرته له نسخې خورئ، او که هیڅ نه خورئ ووایاست.",
    },
  },
  {
    id: "general.allergies",
    slot: "allergies",
    priority: 90,
    required: false,
    text: {
      en: "Do you have any allergy to a medicine or food?",
      ur: "کیا آپ کو کسی دوا یا کھانے سے الرجی ہے؟",
      roman_ur: "Kya aap ko kisi dawa ya khane se allergy hai?",
      ps: "ایا د کوم درمل یا خوړو سره الرجي لرئ؟",
    },
    helper: {
      en: "If none, say no.",
      ur: "اگر نہیں، تو 'نہیں' کہیں۔",
      roman_ur: "Agar nahi, to 'nahi' kahein.",
      ps: "که نه، 'نه' ووایاست.",
    },
  },
  {
    id: "general.past_conditions",
    slot: "past_conditions",
    priority: 100,
    required: false,
    text: {
      en: "Have you had any long-term illness or surgery before?",
      ur: "کیا پہلے کوئی طویل بیماری یا آپریشن ہوا ہے؟",
      roman_ur: "Kya pehle koi lambi bimari ya operation hua hai?",
      ps: "ایا مخکې کومه اوږده ناروغي یا عملیات لرل؟",
    },
  },
  {
    id: "general.prior_consultation",
    slot: "prior_consultation",
    priority: 110,
    required: false,
    text: {
      en: "Have you already seen a doctor for this problem?",
      ur: "کیا اس مسئلے کے لیے پہلے کسی ڈاکٹر سے ملاقات کی؟",
      roman_ur: "Kya is masle ke liye pehle kisi doctor se mulakat ki?",
      ps: "ایا د دې ستونزې لپاره مخکې ډاکټر ته تللې یاست؟",
    },
  },
  {
    id: "general.additional_information",
    slot: "additional_information",
    priority: 120,
    required: false,
    text: {
      en: "Is there anything else you want the doctor to know?",
      ur: "کیا کوئی اور بات ہے جو آپ ڈاکٹر کو بتانا چاہیں؟",
      roman_ur: "Kya koi aur baat hai jo aap doctor ko batana chahein?",
      ps: "ایا بل څه دي چې غواړئ ډاکټر ته یې ووایاست؟",
    },
  },
];

const MENTAL_HEALTH_QUESTIONS: readonly QuestionDefinition[] = [
  {
    id: "mental.main_concern",
    slot: "main_concern",
    priority: 10,
    required: true,
    text: {
      en: "Please tell me in your own words what has been troubling you.",
      ur: "براہِ کرم اپنی زبان میں بتائیں کہ کیا بات پریشان کر رہی ہے۔",
      roman_ur:
        "Baraye meharbani apni zaban mein batayen ke kya baat pareshan kar rahi hai.",
      ps: "مهرباني وکړئ په خپله ژبه ووایاست چې څه شی ستاسو په فکر کې دي.",
    },
    helper: {
      en: "You can speak or type. Take your time.",
      ur: "آپ بول سکتے ہیں یا لکھ سکتے ہیں۔ وقت لیں۔",
      roman_ur: "Aap bol sakte hain ya likh sakte hain. Waqt lein.",
      ps: "تاسو کولای شئ ووایاست یا ولیکئ. وخت واخلئ.",
    },
  },
  {
    id: "mental.duration",
    slot: "duration",
    priority: 20,
    required: true,
    text: {
      en: "How long has this been going on?",
      ur: "یہ کتنے عرصے سے جاری ہے؟",
      roman_ur: "Ye kitne arse se jari hai?",
      ps: "دا څومره وخت کیږي چې دوام لري؟",
    },
  },
  {
    id: "mental.sleep_hours",
    slot: "sleep_hours",
    priority: 30,
    required: true,
    text: {
      en: "On a usual night, how many hours do you sleep?",
      ur: "عام رات میں آپ کتنے گھنٹے سوتے ہیں؟",
      roman_ur: "Aam raat mein aap kitne ghante sote hain?",
      ps: "په عادي شپه کې څو ساعته ویده کیږئ؟",
    },
  },
  {
    id: "mental.sleep_onset",
    slot: "sleep_onset",
    priority: 40,
    required: true,
    text: {
      en: "How long does it take you to fall asleep?",
      ur: "آپ کو نیند آنے میں کتنا وقت لگتا ہے؟",
      roman_ur: "Aap ko neend aane mein kitna waqt lagta hai?",
      ps: "تر څو چې ویده شئ څومره وخت نیسي؟",
    },
  },
  {
    id: "mental.daytime_effect",
    slot: "daytime_effect",
    priority: 50,
    required: false,
    text: {
      en: "How does this affect your day, such as work, study or family?",
      ur: "اس کا آپ کے دن پر کیا اثر ہے، جیسے کام، پڑھائی یا گھر؟",
      roman_ur: "Is ka aap ke din par kya asar hai, jaise kaam, parhai ya ghar?",
      ps: "دا په خپله ورځې څه اثر لري، لکه کار، زده کړه یا کورنۍ؟",
    },
  },
  {
    id: "mental.mood",
    slot: "mood",
    priority: 60,
    required: false,
    text: {
      en: "How has your mood been over the last two weeks?",
      ur: "پچھلے دو ہفتوں میں آپ کا مزاج کیسا رہا؟",
      roman_ur: "Pichhle do hafton mein aap ka mizaj kaisa raha?",
      ps: "په تیرو دوو اونیو کې ستاسو خوی څنګه و؟",
    },
  },
  {
    id: "mental.anxiety",
    slot: "anxiety",
    priority: 70,
    required: false,
    text: {
      en: "Have you felt very worried or restless?",
      ur: "کیا آپ بہت پریشان یا بے چین محسوس کرتے ہیں؟",
      roman_ur: "Kya aap bohat pareshan ya bechain mehsoos karte hain?",
      ps: "ایا ډېر اندېښمن یا بې آرامه یاست؟",
    },
  },
  {
    id: "mental.appetite",
    slot: "appetite",
    priority: 80,
    required: false,
    text: {
      en: "How is your appetite?",
      ur: "آپ کی بھوک کیسی ہے؟",
      roman_ur: "Aap ki bhook kaisi hai?",
      ps: "ستاسو خوراک څنګه دی؟",
    },
  },
  {
    id: "mental.current_medicines",
    slot: "current_medicines",
    priority: 90,
    required: false,
    text: {
      en: "What medicines are you taking at the moment?",
      ur: "اس وقت کون سی دوائیں لے رہے ہیں؟",
      roman_ur: "Is waqt kaunsi dawiyan le rahe hain?",
      ps: "اوس مهال کوم درمل خورئ؟",
    },
  },
  {
    id: "mental.prior_treatment",
    slot: "prior_treatment",
    priority: 100,
    required: false,
    text: {
      en: "Have you had any treatment or counselling for this before?",
      ur: "کیا اس کے لیے پہلے کوئی علاج یا مشاورت لی؟",
      roman_ur: "Kya is ke liye pehle koi ilaj ya mashawarat li?",
      ps: "ایا د دې لپاره مخکې درملنه یا مشوره اخیستې ده؟",
    },
  },
  {
    id: "mental.safety_thoughts",
    slot: "safety_thoughts",
    priority: 110,
    required: true,
    text: {
      en: "In the last two weeks, have you had thoughts of harming yourself or that you would be better off dead?",
      ur: "پچھلے دو ہفتوں میں، کیا آپ کو خود کو نقصان پہنچانے یا مر جانے کے خیال آئے؟",
      roman_ur:
        "Pichhle do hafton mein, kya aap ko khud ko nuqsan pohanchane ya mar jaane ke khayal aaye?",
      ps: "په تیرو دوو اونیو کې، ایا ځان ته د زیان رسولو یا د مړینې فکرونه درلودل؟",
    },
    helper: {
      en: "This question is asked of every patient. If you need help right now, contact emergency services.",
      ur: "یہ سوال ہر مریض سے پوچھا جاتا ہے۔ اگر آپ کو ابھی مدد چاہیے تو ایمرجنسی سے رابطہ کریں۔",
      roman_ur:
        "Ye sawal har mareez se poocha jata hai. Agar aap ko abhi madad chahiye to emergency se rabta karein.",
      ps: "دا پوښتنه له هر ناروغ څخه کیږي. که اوس مرستې ته اړتیا لرئ، له بیړنیو خدماتو سره اړیکه ونیسئ.",
    },
  },
  {
    id: "mental.additional_information",
    slot: "additional_information",
    priority: 120,
    required: false,
    text: {
      en: "Is there anything else you want the doctor to know?",
      ur: "کیا کوئی اور بات ہے جو آپ ڈاکٹر کو بتانا چاہیں؟",
      roman_ur: "Kya koi aur baat hai jo aap doctor ko batana chahein?",
      ps: "ایا بل څه دي چې غواړئ ډاکټر ته یې ووایاست؟",
    },
  },
];

const FOLLOW_UP_QUESTIONS: readonly QuestionDefinition[] = [
  {
    id: "followup.change_since_last_visit",
    slot: "change_since_last_visit",
    priority: 10,
    required: true,
    text: {
      en: "Since your last visit, has anything changed?",
      ur: "پچھلی ملاقات کے بعد کیا کچھ بدلا؟",
      roman_ur: "Pichli mulakat ke baad kya kuch badla?",
      ps: "له تیرې کتنې راهیسې څه بدلون شوی؟",
    },
  },
  {
    id: "followup.adherence",
    slot: "adherence",
    priority: 20,
    required: false,
    text: {
      en: "Are you taking your medicines as the doctor advised?",
      ur: "کیا آپ ڈاکٹر کے بتائے مطابق دوائیں لے رہے ہیں؟",
      roman_ur: "Kya aap doctor ke bataye mutabiq dawiyan le rahe hain?",
      ps: "ایا درمل لکه څنګه چې ډاکټر وویل خورئ؟",
    },
  },
  {
    id: "followup.side_effects",
    slot: "side_effects",
    priority: 30,
    required: false,
    text: {
      en: "Have you noticed any side effects from the medicines?",
      ur: "کیا دواؤں سے کوئی مضر اثر محسوس ہوا؟",
      roman_ur: "Kya dawiyon se koi muzir asar mehsoos hua?",
      ps: "ایا د درملو څخه کومه نیمګړتیا لیدلې ده؟",
    },
  },
  {
    id: "followup.new_symptoms",
    slot: "new_symptoms",
    priority: 40,
    required: false,
    text: {
      en: "Have any new symptoms appeared?",
      ur: "کیا کوئی نئی علامات سامنے آئی ہیں؟",
      roman_ur: "Kya koi nayi alamat samne aayi hain?",
      ps: "ایا نوې نښې څرګندې شوې دي؟",
    },
  },
  {
    id: "followup.questions_for_doctor",
    slot: "questions_for_doctor",
    priority: 50,
    required: false,
    text: {
      en: "What would you like to ask the doctor?",
      ur: "آپ ڈاکٹر سے کیا پوچھنا چاہیں گے؟",
      roman_ur: "Aap doctor se kya poochna chahenge?",
      ps: "له ډاکټر څخه څه پوښتل غواړئ؟",
    },
  },
  {
    id: "followup.additional_information",
    slot: "additional_information",
    priority: 60,
    required: false,
    text: {
      en: "Is there anything else you want the doctor to know?",
      ur: "کیا کوئی اور بات ہے جو آپ ڈاکٹر کو بتانا چاہیں؟",
      roman_ur: "Kya koi aur baat hai jo aap doctor ko batana chahein?",
      ps: "ایا بل څه دي چې غواړئ ډاکټر ته یې ووایاست؟",
    },
  },
];

/**
 * The patient describes the problem once; only what the description left out is
 * asked afterwards, in the order of `completionSlots`.
 */
const FIRST_INTAKE_SLOTS: readonly SlotKey[] = [
  "chief_complaint",
  "duration",
  "severity",
  "current_medicines",
  "allergies",
];

/**
 * Asked only when the doctor's field has no list of its own. For the others they are
 * filled when the patient mentions them, and listed as missing when not.
 */
const COMMON_SLOTS: readonly SlotKey[] = [...FIRST_INTAKE_SLOTS, "prior_consultation"];

/** Filled when the patient mentions them. Never asked. */
const MENTIONED_SLOTS: readonly SlotKey[] = ["associated_symptoms", "past_conditions"];

const INTAKE_NAME = {
  en: "Symptom intake",
  ur: "علامات کا اندراج",
  roman_ur: "Alamat ka indraj",
  ps: "د نښو ثبت",
};

function intakeQuestions(slots: readonly SlotKey[]): QuestionDefinition[] {
  return GENERAL_QUESTIONS.filter((question) =>
    [...slots, ...MENTIONED_SLOTS].includes(question.slot),
  ).map((question) => ({ ...question, id: question.id.replace("general.", "intake.") }));
}

/** For a doctor whose field has no list of its own. */
export const COMMON_TEMPLATE: TemplateDefinition = {
  id: "intake.common",
  name: INTAKE_NAME,
  completionSlots: COMMON_SLOTS,
  questions: intakeQuestions(COMMON_SLOTS),
};

/** What every intake begins with, whatever the type of doctor. */
export const OPENING_QUESTION = COMMON_TEMPLATE.questions.find(
  (question) => question.slot === "chief_complaint",
)!.text;

const SPECIALTY_TEMPLATES: readonly TemplateDefinition[] = SPECIALTY_QUESTIONS.map(
  (set) => {
    const asked = set.questions.filter((question) => !question.retired);
    return {
      id: `intake.${set.specialty.toLowerCase().replace(/ /g, "_")}`,
      specialty: set.specialty,
      name: INTAKE_NAME,
      completionSlots: ["chief_complaint", ...asked.map((question) => question.key)],
      questions: [
        ...COMMON_TEMPLATE.questions,
        ...set.questions.map((question, index) => ({
          id: `intake.${question.key}`,
          slot: question.key,
          priority: 200 + index,
          required: false,
          retired: question.retired,
          text: question.text,
        })),
      ],
    };
  },
);

const TEMPLATES: readonly TemplateDefinition[] = [
  // Drafts and reports made before the questions differed by field still use this.
  {
    id: "intake",
    name: INTAKE_NAME,
    completionSlots: FIRST_INTAKE_SLOTS,
    questions: intakeQuestions(FIRST_INTAKE_SLOTS),
  },
  COMMON_TEMPLATE,
  ...SPECIALTY_TEMPLATES,
  {
    id: "general",
    name: {
      en: "General consultation",
      ur: "عمومی مشورہ",
      roman_ur: "Aam mashwara",
      ps: "عمومي مشوره",
    },
    completionSlots: ["chief_complaint", "onset", "duration"],
    questions: GENERAL_QUESTIONS,
  },
  {
    id: "mental_health",
    name: {
      en: "Mental health consultation",
      ur: "ذہنی صحت کا مشورہ",
      roman_ur: "Zeheni sehat ka mashwara",
      ps: "رواني روغتیا مشوره",
    },
    completionSlots: [
      "main_concern",
      "duration",
      "sleep_hours",
      "sleep_onset",
      "safety_thoughts",
    ],
    questions: MENTAL_HEALTH_QUESTIONS,
  },
  {
    id: "follow_up",
    name: {
      en: "Follow-up consultation",
      ur: "دوبارہ ملاقات",
      roman_ur: "Dobara mulakat",
      ps: "بیا کتنه",
    },
    completionSlots: ["change_since_last_visit"],
    questions: FOLLOW_UP_QUESTIONS,
  },
];

export type TemplateId = (typeof TEMPLATES)[number]["id"];

const TEMPLATE_BY_ID = new Map(TEMPLATES.map((template) => [template.id, template]));

export function getTemplate(id: string): TemplateDefinition | undefined {
  return TEMPLATE_BY_ID.get(id);
}

/** The first demo doctors were stored under the name of the field, not of the doctor. */
const OTHER_NAMES: Record<string, string> = {
  Cardiology: "Cardiologist",
  Dermatology: "Dermatologist",
};

/** The questions to ask a patient who will see a doctor of this field. */
export function intakeTemplateFor(specialty: string | null): TemplateDefinition {
  const name = specialty === null ? null : (OTHER_NAMES[specialty] ?? specialty);
  return (
    SPECIALTY_TEMPLATES.find((template) => template.specialty === name) ?? COMMON_TEMPLATE
  );
}

export function allTemplates(): readonly TemplateDefinition[] {
  return TEMPLATES;
}

export function isTemplateId(value: string): boolean {
  return TEMPLATE_BY_ID.has(value);
}
