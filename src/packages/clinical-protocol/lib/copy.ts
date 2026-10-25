import type { Locale } from "./types";

export const REPORT_DISCLAIMER: Record<Locale, string> = {
  en: "This report is a summary of the answers the patient gave. It is not a diagnosis, prescription or treatment recommendation. The doctor must make an independent clinical assessment.",
  ur: "یہ رپورٹ مریض کے دیے گئے جوابات کا خلاصہ ہے۔ یہ تشخیص، نسخہ یا علاج کی تجویز نہیں ہے۔ ڈاکٹر کو خود آزاد طبی جائزہ لینا ہوگا۔",
  roman_ur:
    "Ye report mareez ke diye gaye jawabat ka khulasa hai. Ye diagnosis, nuskha ya ilaj ki tajweez nahi hai. Doctor ko khud azad tibbi jaiza lena hoga.",
  ps: "دا راپور د ناروغ د ورکړل شوو ځوابونو لنډیز دی. دا تشخیص، نسخه یا د درملنې وړاندیز نه دی. ډاکټر باید خپل خپلواک طبي ارزونه وکړي.",
};

export const EMERGENCY_COPY: Record<
  Locale,
  { title: string; body: string; instruction: string; numbers: string }
> = {
  en: {
    title: "This may need emergency care",
    body: "Based on what you told us, please do not wait for your appointment.",
    instruction: "Call emergency services now or go to the nearest emergency department.",
    numbers: "Rescue 1122 · Edhi 115",
  },
  ur: {
    title: "اس میں ایمرجنسی دیکھ بھال کی ضرورت ہو سکتی ہے",
    body: "آپ کی بتائی ہوئی معلومات کی بنیاد پر، براہِ کرم اپنی ملاقات کا انتظار نہ کریں۔",
    instruction: "ابھی ایمرجنسی خدمات کو کال کریں یا قریب کے ایمرجنسی شعبے میں جائیں۔",
    numbers: "ریسکیو 1122 · ایدھی 115",
  },
  roman_ur: {
    title: "Is mein emergency dekh bhal ki zaroorat ho sakti hai",
    body: "Aap ki batayi hui maloomat ki bunyad par, baraye meharbani apni mulakat ka intezar na karein.",
    instruction: "Abhi emergency services ko call karein ya qareeb ke emergency department mein jayein.",
    numbers: "Rescue 1122 · Edhi 115",
  },
  ps: {
    title: "دا ممکن بیړنۍ پاملرنې ته اړتیا ولري",
    body: "د هغه څه پر بنسټ چې موږ ته مو وویل، مهرباني وکړئ د خپلې کتنې انتظار مه کوئ.",
    instruction: "اوس مهال بیړنیو خدماتو ته زنګ ووهئ یا نږدې بیړني څانګې ته لاړ شئ.",
    numbers: "ریسکیو ۱۱۲۲ · ایدھي ۱۱۵",
  },
};

export const URGENT_COPY: Record<Locale, { title: string; body: string }> = {
  en: {
    title: "Please seek care soon",
    body: "Your answers suggest you should be seen quickly. Contact the clinic today, and use emergency services if you feel worse.",
  },
  ur: {
    title: "براہِ کرم جلد دیکھ بھال حاصل کریں",
    body: "آپ کے جوابات بتاتے ہیں کہ جلد معائنہ ضروری ہے۔ آج کلینک سے رابطہ کریں، اور اگر حالت بگڑے تو ایمرجنسی خدمات لیں۔",
  },
  roman_ur: {
    title: "Baraye meharbani jald dekh bhal hasil karein",
    body: "Aap ke jawabat batate hain ke jald muaina zaroori hai. Aaj clinic se rabta karein, aur agar halat bigre to emergency services lein.",
  },
  ps: {
    title: "مهرباني وکړئ ژر پاملرنه ترلاسه کړئ",
    body: "ستاسو ځوابونه ښیي چې ژر معاینه اړینه ده. نن ورځ له کلینیک سره اړیکه ونیسئ، او که حالت خراب شو بیړنیو خدماتو ته مراجعه وکړئ.",
  },
};

export const NO_DIAGNOSIS_REPLY: Record<Locale, string> = {
  en: "I cannot suggest a diagnosis or a medicine. The doctor will decide that during your consultation.",
  ur: "میں تشخیص یا دوا تجویز نہیں کر سکتا۔ یہ فیصلہ آپ کے مشورے کے دوران ڈاکٹر کریں گے۔",
  roman_ur: "Main diagnosis ya dawa tajweez nahi kar sakta. Ye faisla aap ke mashware ke doran doctor karenge.",
  ps: "زه نشم کولای تشخیص یا درمل وړاندیز کړم. دا پریکړه به ستاسو د مشورې پر مهال ډاکټر وکړي.",
};
