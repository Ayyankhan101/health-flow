import type { Locale } from "@/packages/clinical-protocol";

export interface PatientCopy {
  htmlLang: string;
  languageName: string;
  chooseLanguage: string;
  continueLabel: string;
  consentTitle: string;
  consentIntro: string;
  consentPoints: string[];
  consentPrivacy: string;
  consentCheckbox: string;
  start: string;
  startSpeaking: string;
  tapToAnswer: string;
  stop: string;
  stopBody: string;
  deliveredTitle: string;
  deliveredBody: string;
  escalatedBody: string;
  questionOf: string;
  speak: string;
  listening: string;
  stopListening: string;
  typeInstead: string;
  typePlaceholder: string;
  send: string;
  skip: string;
  readAloud: string;
  mute: string;
  transcript: string;
  youSaid: string;
  completedTitle: string;
  completedBody: string;
  closedTitle: string;
  closedBody: string;
  expiredTitle: string;
  expiredBody: string;
  invalidTitle: string;
  invalidBody: string;
  emergencyCall: string;
  errorGeneric: string;
  errorRate: string;
  errorEmpty: string;
  footer: string;
  privacyNote: string;
  progress: string;
  voiceUnavailable: string;
  demoNote: string;
  introSteps: { title: string; body: string }[];
  introNext: string;
  introSkip: string;
  introDone: string;
  introOpen: string;
}

const en: PatientCopy = {
  htmlLang: "en",
  languageName: "English",
  chooseLanguage: "Choose your language",
  continueLabel: "Continue",
  consentTitle: "Before we start",
  consentIntro:
    "Healthflow asks about your health problem before your appointment and writes a summary for your doctor. It is not a doctor, and it does not diagnose or prescribe.",
  consentPoints: [
    "You will answer questions in your own words, by speaking or typing.",
    "Your answers become a report that only your doctor at this clinic can read.",
    "You can skip a question, or stop at any time.",
    "If your answers suggest an emergency, we will ask you to seek emergency care immediately.",
  ],
  consentPrivacy:
    "Your name and phone number are not sent to the AI services. Recordings are deleted after {audioDays} days and transcripts after {transcriptDays} days.",
  consentCheckbox: "I understand, and I agree to share this report with my doctor.",
  start: "Start the interview",
  startSpeaking: "Speak with voice",
  tapToAnswer: "Tap to answer",
  stop: "Stop the interview",
  stopBody:
    "Stop the interview? Your answers so far will be sent to your doctor as an unfinished report, and the link will close.",
  deliveredTitle: "Your interview is finished",
  deliveredBody:
    "Your report has been sent to {doctor} at {clinic}. There is nothing more to do here — please keep your appointment.",
  escalatedBody:
    "Your answers were sent to {doctor} at {clinic}, and you were asked to seek urgent care. If your symptoms get worse, seek care sooner.",
  questionOf: "Question {current} of {total}",
  speak: "Speak",
  listening: "Listening… tap to stop",
  stopListening: "Stop and use this",
  typeInstead: "Type instead",
  typePlaceholder: "Type your answer here",
  send: "Send answer",
  skip: "Skip this question",
  readAloud: "Read questions aloud",
  mute: "Mute",
  transcript: "Your words",
  youSaid: "You said",
  completedTitle: "Thank you — your report is ready",
  completedBody:
    "Your answers have been sent to {doctor} at {clinic}. Please keep your appointment. If your symptoms get worse, seek care sooner.",
  closedTitle: "This interview is already finished",
  closedBody: "Your report has been sent to your doctor. Contact the clinic if you need to change anything.",
  expiredTitle: "This link has expired",
  expiredBody: "Ask the clinic to send you a new interview link.",
  invalidTitle: "This link is not valid",
  invalidBody: "Check that you used the full link from the clinic.",
  emergencyCall: "If this is an emergency, call now:",
  errorGeneric: "Something went wrong. Please try again.",
  errorRate: "Too many attempts. Please wait a minute and try again.",
  errorEmpty: "Please write or say something before sending.",
  footer: "Guiding Patients. Supporting Doctors.",
  privacyNote: "Your answers are private to your clinic.",
  progress: "{answered} of {total} answered",
  voiceUnavailable: "Voice is unavailable. You can type your answer.",
  demoNote: "Pilot mode: voice transcription runs offline in this environment.",
  introSteps: [
    {
      title: "Answer in your own words",
      body: "Healthflow asks one question at a time. Speak your answer or type it — there are no wrong answers, and you can skip anything.",
    },
    {
      title: "Only your doctor sees this",
      body: "Your answers become a report for the doctor you are seeing at this clinic. Your name and phone number are not sent to the AI services.",
    },
    {
      title: "You are in control",
      body: "You can stop at any time. If your answers suggest an emergency, the interview stops and you are asked to seek care immediately.",
    },
  ],
  introNext: "Next",
  introSkip: "Skip",
  introDone: "Got it",
  introOpen: "How this works",
};

const romanUr: PatientCopy = {
  htmlLang: "ur-Latn",
  languageName: "Roman Urdu",
  chooseLanguage: "Apni zaban chunein",
  continueLabel: "Aage barhein",
  consentTitle: "Shuru karne se pehle",
  consentIntro:
    "Healthflow aap ki appointment se pehle aap ki takleef ke bare mein poochta hai aur doctor ke liye khulasa banata hai. Ye doctor nahi hai, na diagnosis karta hai aur na dawa batata hai.",
  consentPoints: [
    "Aap apne alfaz mein jawab dein, bol kar ya likh kar.",
    "Aap ke jawabat se ek report banti hai jo sirf is clinic ke aap ke doctor dekh sakte hain.",
    "Aap koi sawal skip kar sakte hain, ya kabhi bhi rok sakte hain.",
    "Agar jawabat se emergency ka andesha ho, to hum aap ko foran emergency care lene ko kahenge.",
  ],
  consentPrivacy:
    "Aap ka naam aur phone number AI services ko nahi bheja jata. Recording {audioDays} din baad aur transcript {transcriptDays} din baad delete ho jate hain.",
  consentCheckbox: "Main samajh gaya/gayi hoon, aur apni report doctor ke sath share karne par razi hoon.",
  start: "Interview shuru karein",
  startSpeaking: "Awaz se baat karein",
  tapToAnswer: "Jawab dene ke liye tap karein",
  stop: "Interview rok dein",
  stopBody:
    "Interview rokein? Ab tak ke jawabat unfinished report ke tor par doctor ko bhej diye jayenge, aur link band ho jayega.",
  deliveredTitle: "Aap ka interview mukammal ho gaya hai",
  deliveredBody:
    "Aap ki report {clinic} mein {doctor} ko bhej di gayi hai. Yahan aur kuch nahi karna — apni appointment par zaroor aayen.",
  escalatedBody:
    "Aap ke jawabat {clinic} mein {doctor} ko bhej diye gaye hain, aur aap ko foran care lene ko kaha gaya hai. Agar takleef barh jaye to jald ilaj lein.",
  questionOf: "Sawal {current} kul {total} mein se",
  speak: "Bol kar batayen",
  listening: "Sun rahe hain… rokne ke liye tap karein",
  stopListening: "Rok kar ye istemal karein",
  typeInstead: "Likh kar batayen",
  typePlaceholder: "Apna jawab yahan likhein",
  send: "Jawab bhejein",
  skip: "Ye sawal skip karein",
  readAloud: "Sawal bol kar sunayen",
  mute: "Awaz band karein",
  transcript: "Aap ke alfaz",
  youSaid: "Aap ne kaha",
  completedTitle: "Shukriya — aap ki report tayyar hai",
  completedBody:
    "Aap ke jawabat {clinic} mein {doctor} ko bhej diye gaye hain. Apni appointment par zaroor aayen. Agar takleef barh jaye to jald ilaj lein.",
  closedTitle: "Ye interview mukammal ho chuka hai",
  closedBody: "Aap ki report doctor ko bhej di gayi hai. Kuch tabdeel karna ho to clinic se rabta karein.",
  expiredTitle: "Ye link ki muddat khatam ho gayi hai",
  expiredBody: "Clinic se naya interview link mangwayen.",
  invalidTitle: "Ye link durust nahi hai",
  invalidBody: "Check karein ke aap ne clinic ka poora link khola hai.",
  emergencyCall: "Agar emergency hai to abhi call karein:",
  errorGeneric: "Kuch ghalat hua. Baraye meharbani dobara koshish karein.",
  errorRate: "Bohat zyada koshishein. Ek minute baad dobara koshish karein.",
  errorEmpty: "Bhejne se pehle kuch likhein ya bolein.",
  footer: "Guiding Patients. Supporting Doctors.",
  privacyNote: "Aap ke jawabat sirf aap ke clinic ke liye hain.",
  progress: "{total} mein se {answered} jawab mil gaye",
  voiceUnavailable: "Awaz available nahi. Aap likh kar jawab de sakte hain.",
  demoNote: "Pilot mode: is environment mein awaz offline chalti hai.",
  introSteps: [
    {
      title: "Apne alfaz mein jawab dein",
      body: "Healthflow ek waqt mein ek sawal poochta hai. Jawab bol kar dein ya likh kar — koi jawab ghalat nahi, aur aap kuch bhi skip kar sakte hain.",
    },
    {
      title: "Sirf aap ka doctor dekh sakta hai",
      body: "Aap ke jawabat us clinic ke doctor ke liye report banate hain jahan aap ja rahe hain. Aap ka naam aur phone number AI services ko nahi bheja jata.",
    },
    {
      title: "Faisla aap ka hai",
      body: "Aap kabhi bhi rok sakte hain. Agar jawabat se emergency ka andesha ho to interview ruk jata hai aur aap ko foran care lene ko kaha jata hai.",
    },
  ],
  introNext: "Agla",
  introSkip: "Skip karein",
  introDone: "Samajh gaya",
  introOpen: "Ye kaise chalta hai",
};

const ur: PatientCopy = {
  htmlLang: "ur",
  languageName: "اردو",
  chooseLanguage: "اپنی زبان منتخب کریں",
  continueLabel: "آگے بڑھیں",
  consentTitle: "شروع کرنے سے پہلے",
  consentIntro:
    "Healthflow آپ کی ملاقات سے پہلے آپ کی تکلیف کے بارے میں پوچھتا ہے اور ڈاکٹر کے لیے خلاصہ بناتا ہے۔ یہ ڈاکٹر نہیں ہے، نہ تشخیص کرتا ہے اور نہ دوا بتاتا ہے۔",
  consentPoints: [
    "آپ اپنے الفاظ میں جواب دیں، بول کر یا لکھ کر۔",
    "آپ کے جوابات سے ایک رپورٹ بنتی ہے جو صرف اسی کلینک کے آپ کے ڈاکٹر دیکھ سکتے ہیں۔",
    "آپ کوئی سوال چھوڑ سکتے ہیں، یا کسی بھی وقت رک سکتے ہیں۔",
    "اگر جوابات سے ایمرجنسی کا اندیشہ ہو تو ہم آپ کو فوراً ایمرجنسی دیکھ بھال لینے کو کہیں گے۔",
  ],
  consentPrivacy:
    "آپ کا نام اور فون نمبر AI خدمات کو نہیں بھیجا جاتا۔ ریکارڈنگ {audioDays} دن بعد اور ٹرانسکرپٹ {transcriptDays} دن بعد حذف ہو جاتے ہیں۔",
  consentCheckbox: "میں سمجھ گیا/گئی ہوں، اور اپنی رپورٹ ڈاکٹر کے ساتھ شیئر کرنے پر راضی ہوں۔",
  start: "انٹرویو شروع کریں",
  startSpeaking: "آواز سے بات کریں",
  tapToAnswer: "جواب دینے کے لیے ٹیپ کریں",
  stop: "انٹرویو روکیں",
  stopBody:
    "انٹرویو روکیں؟ اب تک کے جوابات نامکمل رپورٹ کے طور پر ڈاکٹر کو بھیج دیے جائیں گے، اور لنک بند ہو جائے گا۔",
  deliveredTitle: "آپ کا انٹرویو مکمل ہو گیا ہے",
  deliveredBody:
    "آپ کی رپورٹ {clinic} میں {doctor} کو بھیج دی گئی ہے۔ یہاں اور کچھ نہیں کرنا — اپنی ملاقات پر ضرور آئیں۔",
  escalatedBody:
    "آپ کے جوابات {clinic} میں {doctor} کو بھیج دیے گئے ہیں، اور آپ کو فوراً دیکھ بھال لینے کو کہا گیا ہے۔ اگر تکلیف بڑھ جائے تو جلدی علاج لیں۔",
  questionOf: "سوال {current} از {total}",
  speak: "بول کر بتائیں",
  listening: "سن رہے ہیں… روکنے کے لیے دبائیں",
  stopListening: "روک کر یہ استعمال کریں",
  typeInstead: "لکھ کر بتائیں",
  typePlaceholder: "اپنا جواب یہاں لکھیں",
  send: "جواب بھیجیں",
  skip: "یہ سوال چھوڑ دیں",
  readAloud: "سوالات بول کر سنائیں",
  mute: "آواز بند کریں",
  transcript: "آپ کے الفاظ",
  youSaid: "آپ نے کہا",
  completedTitle: "شکریہ — آپ کی رپورٹ تیار ہے",
  completedBody:
    "آپ کے جوابات {clinic} میں {doctor} کو بھیج دیے گئے ہیں۔ اپنی ملاقات پر ضرور آئیں۔ اگر تکلیف بڑھ جائے تو جلدی علاج لیں۔",
  closedTitle: "یہ انٹرویو مکمل ہو چکا ہے",
  closedBody: "آپ کی رپورٹ ڈاکٹر کو بھیج دی گئی ہے۔ کچھ تبدیل کرنا ہو تو کلینک سے رابطہ کریں۔",
  expiredTitle: "اس لنک کی مدت ختم ہو گئی ہے",
  expiredBody: "کلینک سے نیا انٹرویو لنک منگوائیں۔",
  invalidTitle: "یہ لنک درست نہیں ہے",
  invalidBody: "چیک کریں کہ آپ نے کلینک کا پورا لنک کھولا ہے۔",
  emergencyCall: "اگر ایمرجنسی ہے تو ابھی کال کریں:",
  errorGeneric: "کچھ غلط ہوا۔ براہِ کرم دوبارہ کوشش کریں۔",
  errorRate: "بہت زیادہ کوششیں۔ ایک منٹ بعد دوبارہ کوشش کریں۔",
  errorEmpty: "بھیجنے سے پہلے کچھ لکھیں یا بولیں۔",
  footer: "Guiding Patients. Supporting Doctors.",
  privacyNote: "آپ کے جوابات صرف آپ کے کلینک کے لیے ہیں۔",
  progress: "{total} میں سے {answered} جواب مل گئے",
  voiceUnavailable: "آواز دستیاب نہیں۔ آپ لکھ کر جواب دے سکتے ہیں۔",
  demoNote: "پائلٹ موڈ: اس ماحول میں آواز آف لائن چلتی ہے۔",
  introSteps: [
    {
      title: "اپنے الفاظ میں جواب دیں",
      body: "Healthflow ایک وقت میں ایک سوال پوچھتا ہے۔ جواب بول کر دیں یا لکھ کر — کوئی جواب غلط نہیں، اور آپ کچھ بھی چھوڑ سکتے ہیں۔",
    },
    {
      title: "صرف آپ کا ڈاکٹر دیکھ سکتا ہے",
      body: "آپ کے جوابات اسی کلینک کے ڈاکٹر کے لیے رپورٹ بناتے ہیں جہاں آپ جا رہے ہیں۔ آپ کا نام اور فون نمبر AI خدمات کو نہیں بھیجا جاتا۔",
    },
    {
      title: "فیصلہ آپ کا ہے",
      body: "آپ کسی بھی وقت روک سکتے ہیں۔ اگر جوابات سے ایمرجنسی کا اندیشہ ہو تو انٹرویو رک جاتا ہے اور آپ کو فوراً دیکھ بھال لینے کو کہا جاتا ہے۔",
    },
  ],
  introNext: "اگلا",
  introSkip: "چھوڑ دیں",
  introDone: "سمجھ گیا",
  introOpen: "یہ کیسے کام کرتا ہے",
};

const ps: PatientCopy = {
  htmlLang: "ps",
  languageName: "پښتو",
  chooseLanguage: "خپله ژبه وټاکئ",
  continueLabel: "مخکې ولاړ شئ",
  consentTitle: "تر پیل مخکې",
  consentIntro:
    "Healthflow ستاسو د کتنې مخکې ستاسو د ستونزې په اړه پوښتنې کوي او ستاسو د ډاکټر لپاره لنډیز جوړوي. دا ډاکټر نه دی، نه تشخیص کوي او نه درمل وړاندیز کوي.",
  consentPoints: [
    "خپل ځوابونه په خپلو الفاظو ورکړئ، په وینا یا لیکلو.",
    "ستاسو ځوابونه یو راپور جوړوي چې یوازې همدې کلینیک کې ستاسو ډاکټر لوستلای شي.",
    "تاسو کولای شئ یوه پوښتنه پرېږدئ، یا هر وخت ودروئ.",
    "که ستاسو ځوابونه بیړنۍ حالت وښیي، موږ به تاسو ته ووایو چې سمدلاسه بیړنۍ پاملرنه ترلاسه کړئ.",
  ],
  consentPrivacy:
    "ستاسو نوم او د تلیفون شمېره AI خدماتو ته نه لیږل کیږي. ثبتونه د {audioDays} ورځو وروسته او ټرانسکرپټ د {transcriptDays} ورځو وروسته حذفیږي.",
  consentCheckbox: "زه پوه شوم، او د خپل راپور د ډاکټر سره شریکولو ته رضایت لرم.",
  start: "مرکه پیل کړئ",
  startSpeaking: "په وینا ووایاست",
  tapToAnswer: "د ځواب لپاره ټک وکړئ",
  stop: "مرکه ودروئ",
  stopBody:
    "مرکه ودروئ؟ تر اوسه پرې ځوابونه نابشپړه راپور په توګه ډاکټر ته لیږل کیږي او لینک تړل کیږي.",
  deliveredTitle: "ستاسو مرکه بشپړه شوه",
  deliveredBody:
    "ستاسو راپور {clinic} کې {doctor} ته لیږل شوه. دلته نور څه اړین نه دی — خپله کتنه ته ضرور راشئ.",
  escalatedBody:
    "ستاسو ځوابونه {clinic} کې {doctor} ته لیږل شوي او تاسو ته سمدلاسه پاملرنه ترلاسه کړئ ویل شو. که ستاسو حالت خراب شي، ژر پاملرنه ترلاسه کړئ.",
  questionOf: "پوښتنه {current} له {total} څخه",
  speak: "په وینا ووایاست",
  listening: "اورو… د بندولو لپاره ټک وکړئ",
  stopListening: "ودروئ او دا وکاروئ",
  typeInstead: "په لیکلو ووایاست",
  typePlaceholder: "خپل ځواب دلته ولیکئ",
  send: "ځواب ولېږئ",
  skip: "دا پوښتنه پرېږدئ",
  readAloud: "پوښتنې په لوړ آواز ولولئ",
  mute: "غږ بند کړئ",
  transcript: "ستاسو الفاظ",
  youSaid: "تاسو وویل",
  completedTitle: "مننه — ستاسو راپور چمتو دی",
  completedBody:
    "ستاسو ځوابونه {clinic} کې {doctor} ته لیږل شوي. خپلې کتنې ته راشئ. که ستاسو حالت خراب شي، ژر پاملرنه ترلاسه کړئ.",
  closedTitle: "دا مرکه بشپړه شوې ده",
  closedBody: "ستاسو راپور ډاکټر ته لیږل شوی. که څه بدلول غواړئ، له کلینیک سره اړیکه ونیسئ.",
  expiredTitle: "د دې لینک موده پای ته رسیدلې ده",
  expiredBody: "له کلینیک څخه نوی لینک وغواړئ.",
  invalidTitle: "دا لینک سم نه دی",
  invalidBody: "وګورئ چې تاسو د کلینیک بشپړ لینک پرانیستی.",
  emergencyCall: "که بیړنی حالت دی، اوس زنګ ووهئ:",
  errorGeneric: "یوه ستونزه رامنځته شوه. مهرباني وکړئ بیا هڅه وکړئ.",
  errorRate: "ډېرې هڅې. یوه دقیقه وروسته بیا هڅه وکړئ.",
  errorEmpty: "د لیږلو مخکې یو څه ولیکئ یا ووایاست.",
  footer: "Guiding Patients. Supporting Doctors.",
  privacyNote: "ستاسو ځوابونه یوازې ستاسو کلینیک ته دي.",
  progress: "{answered} له {total} ځوابونه",
  voiceUnavailable: "غږ نشته. تاسو کولای شئ ولیکئ.",
  demoNote: "پایلټ حالت: په دې چاپېریال کې غږ آفلاین دی.",
  introSteps: [
    {
      title: "په خپلو الفاظو ورکړئ",
      body: "Healthflow په یو وخت یوې پوښتنه پوښتاي. ځواب په وینا ورکړئ یا لیکلو — هیچ ځواب ناسمه نه دی، او تاسو هر څه کولای شئ پرېږدئ.",
    },
    {
      title: "یوازې ستاسو ډاکټر ولیدای شي",
      body: "ستاسو ځوابونه همدې کلینیک ډاکټر لپاره راپور جوړوي چې تاسو ته ځئ. ستاسو نوم او د تلیفون شمېره AI خدماتو ته نه لیږل کیږي.",
    },
    {
      title: "بیاړ ستاسو دی",
      body: "تاسو هر وخت کولای شئ ودروئ. که ستاسو ځوابونوڅخه بیړنۍ حالت وښیي، مرکه درېږي او تاسو ته سمدلاسه پاملرنه ترلاسه کړئ ویل کیږي.",
    },
  ],
  introNext: "بل",
  introSkip: "پرېږدئ",
  introDone: "پوه شوم",
  introOpen: "دا څنګه کار کوي",
};

export const PATIENT_COPY: Record<Locale, PatientCopy> = {
  en,
  ur,
  roman_ur: romanUr,
  ps,
};

export function patientCopy(locale: Locale): PatientCopy {
  return PATIENT_COPY[locale] ?? en;
}

export function interpolate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : `{${key}}`,
  );
}
