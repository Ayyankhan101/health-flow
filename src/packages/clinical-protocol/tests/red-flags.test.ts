import { describe, expect, it } from "vitest";
import {
  LOCALES,
  RED_FLAG_RULES,
  emergencyRuleCount,
  evaluateRedFlags,
  evaluateRedFlagsAnyLanguage,
} from "../index";

describe("red flag rules", () => {
  it("keeps the emergency rule set pinned until a reviewed version replaces it", () => {
    expect(emergencyRuleCount()).toBe(8);
    expect(RED_FLAG_RULES.map((rule) => rule.id)).toEqual([
      "chest_pain",
      "breathless_at_rest",
      "severe_bleeding",
      "stroke_signs",
      "worst_headache",
      "suicidal_ideation",
      "seizure",
      "pregnancy_bleeding",
      "high_fever",
      "persistent_vomiting",
    ]);
  });

  it("escalates chest pain in English", () => {
    const rule = evaluateRedFlags("I have chest pain since this morning", "en");
    expect(rule?.id).toBe("chest_pain");
    expect(rule?.severity).toBe("emergency");
  });

  it("escalates Urdu and Roman Urdu phrasings", () => {
    expect(evaluateRedFlags("مجھے سینے میں درد ہو رہا ہے", "ur")?.id).toBe("chest_pain");
    expect(evaluateRedFlags("Seene mein dard ho raha hai", "roman_ur")?.id).toBe(
      "chest_pain",
    );
  });

  it("ignores a negated symptom", () => {
    expect(evaluateRedFlags("I have no chest pain", "en")).toBeNull();
    expect(evaluateRedFlags("mujhe seene mein dard nahi hai", "roman_ur")).toBeNull();
  });

  it("ignores a symptom negated in Urdu or Pashto", () => {
    expect(evaluateRedFlags("مجھے سینے میں درد نہیں ہے", "ur")).toBeNull();
    expect(evaluateRedFlags("نہ سینے میں درد ہے نہ بخار", "ur")).toBeNull();
    expect(evaluateRedFlags("سینے میں درد بالکل نہیں ہے", "ur")).toBeNull();
    expect(evaluateRedFlags("په سینه کې درد نه لرم", "ps")).toBeNull();
    expect(evaluateRedFlags("په سینه کې درد نشته", "ps")).toBeNull();
  });

  it.each([
    ["one month, before it", "ایک مہینہ سے سینے میں درد ہے", "ur"],
    ["bathing, before it", "نہانے کے بعد سینے میں درد ہوتا ہے", "ur"],
    ["daily, after it", "سینے میں درد روزانہ ہوتا ہے", "ur"],
    ["nine days, before it", "نهه ورځې کېږي چې په سینه کې درد لرم", "ps"],
    ["prayer, cut short after it", "seene mein dard hota hai namaz ke waqt", "roman_ur"],
  ] as const)("does not read a no inside another word: %s", (_word, text, locale) => {
    expect(evaluateRedFlags(text, locale)?.id).toBe("chest_pain");
  });

  it.each([
    ["cannot sleep", "seene mein dard hai mai nahi so sakta", "roman_ur"],
    ["did not sleep today", "seene mein dard hai aaj nahi soya", "roman_ur"],
    ["no sleep", "په سینه کې درد لرم خوب نشته", "ps"],
  ] as const)(
    "does not reach for a no further behind the symptom: %s",
    (_, text, locale) => {
      expect(evaluateRedFlags(text, locale)?.id).toBe("chest_pain");
    },
  );

  it("still escalates when the negation belongs to another symptom", () => {
    expect(evaluateRedFlags("No fever, but I cannot breathe", "en")?.id).toBe(
      "breathless_at_rest",
    );
  });

  it.each([
    ["Urdu but", "مجھے بخار نہیں ہے لیکن سینے میں درد ہے", "ur"],
    ["Urdu but, second word", "بخار نہیں ہے مگر سینے میں درد ہے", "ur"],
    ["Urdu and", "بخار نہیں ہے اور سینے میں درد ہے", "ur"],
    ["Urdu or, after not knowing", "پتہ نہیں گیس ہے یا سینے میں درد", "ur"],
    ["Urdu question mark", "کیا یہ ٹھیک نہیں؟ سینے میں درد ہے", "ur"],
    ["Pashto but", "تبه نه لرم خو په سینه کې درد لرم", "ps"],
    ["Pashto but, second word", "تبه نه لرم مګر په سینه کې درد لرم", "ps"],
    ["Pashto but, before nine", "تبه نه لرم خو نهه ورځې په سینه کې درد لرم", "ps"],
    ["Pashto and", "تبه نشته او په سینه کې درد لرم", "ps"],
    ["Pashto or, after not knowing", "نه پوهیږم چې ګاز دی یا په سینه کې درد", "ps"],
    ["Roman Urdu but", "bukhar nahi hai lekin seene mein dard hai", "roman_ur"],
  ] as const)(
    "ends the reach of a no where the sentence turns: %s",
    (_, text, locale) => {
      expect(evaluateRedFlags(text, locale)?.id).toBe("chest_pain");
    },
  );

  it.each([
    ["neither nor", "نہ سینے میں درد ہے اور نہ بخار", "ur"],
    ["or inside another word", "کبھی نہیں آیا سینے میں درد", "ur"],
    ["Pashto but, used to stress the no", "په سینه کې درد خو نشته", "ps"],
    ["the same with another no", "په سینه کې درد خو نه لرم", "ps"],
    ["the same with none at all", "په سینه کې درد خو هیڅ نشته", "ps"],
  ] as const)("still ignores a denied symptom: %s", (_, text, locale) => {
    expect(evaluateRedFlags(text, locale)).toBeNull();
  });

  // Speech arrives without commas, and people mix their languages in one sentence.
  it.each([
    ["does not stop", "seene mein dard ruk nahi raha"],
    ["does not stop, other order", "seene mein dard nahi ruk raha"],
    ["does not go away", "seene mein dard nahi ja raha"],
    ["does not lessen", "seene mein dard kam nahi ho raha"],
    ["is unbearable", "seene mein dard bardasht nahi ho raha"],
    ["cannot sleep", "seene mein dard hai so nahi sakta"],
    ["cannot sleep, other order", "seene mein dard hai nahi so sakta"],
    ["does not know why", "seene mein dard pata nahi kyun"],
    ["asks to agree", "seene mein dard hai na"],
    ["Urdu, does not stop", "سینے میں درد رک نہیں رہا"],
    ["Urdu, does not stop, other order", "سینے میں درد نہیں رک رہا"],
    ["Urdu, does not lessen", "سینے میں درد کم نہیں ہو رہا"],
    ["Urdu, cannot sleep", "سینے میں درد ہے سو نہیں سکتا"],
    ["Pashto, sleep does not come", "په سینه کې درد لرم خوب نه راځي"],
    ["Pashto, does not lessen", "په سینه کې درد نه کمېږي"],
    ["a seizure that does not stop", "daura ruk nahi raha"],
    ["a fever that does not go down", "tez bukhar utar nahi raha"],
    ["no sleep before it", "mujhe neend nahi aati seene mein dard hai"],
    ["no fever before it", "bukhar nahi hai seene mein dard hai"],
    ["no fever before it, without a verb", "bukhar nahi seene mein dard"],
    ["Urdu, no fever before it", "بخار نہیں ہے سینے میں درد ہے"],
    ["Urdu, a medicine that did not help", "دوا سے فرق نہیں پڑا سینے میں درد ہے"],
    ["Pashto, since the morning", "د سهار نه په سینه کې درد لرم"],
    ["no to the question, then the pain", "nahi mujhe seene mein dard hai"],
    ["English, not well", "I am not feeling well I have chest pain"],
    ["English, a no with its reason", "I did not sleep because of chest pain"],
    ["English, does not go away", "chest pain is not going away"],
    ["mixed", "mujhe chest pain ho raha hai"],
    ["mixed, does not stop", "chest pain ruk nahi raha"],
    ["no to the question, then does not stop", "nahi seene mein dard nahi ruk raha"],
    ["cannot bear it", "seene mein dard nahi seh sakta"],
    ["cannot get hold of it", "seene mein dard nahi sambhal raha"],
    ["does not know why, other order", "seene mein dard nahi pata kyun"],
    ["does not lessen, lessen said last", "seene mein dard nahi ho raha kam"],
    ["na as a filler word", "mujhe na seene mein dard ho raha hai"],
    ["na as a filler word, twice", "mujhe na seene mein dard hai na"],
    ["English, cannot get rid of it", "I can't get chest pain to go away"],
    ["no to the question, then only the pain", "nahi seene mein dard"],
    ["neither stops nor", "na seene mein dard ruk raha hai na saans aa rahi hai"],
    ["no to the question, then what happens now", "nahi ab ho raha hai seene mein dard"],
  ])("raises the warning when the no is about something else: %s", (_, text) => {
    expect(evaluateRedFlagsAnyLanguage(text, "roman_ur")).not.toBeNull();
  });

  it.each([
    ["not at all", "seene mein dard bilkul bhi nahi hai"],
    ["not today", "seene mein dard aaj nahi hai"],
    ["never was", "seene mein dard kabhi nahi hua"],
    ["does not happen", "seene mein dard nahi hota"],
    ["does not happen, other order", "seene mein dard hota nahi hai"],
    ["is not felt", "seene mein dard mehsoos nahi hota"],
    ["is not, as spoken", "seene mein dard hai hi nahi"],
    ["only a cough", "seene mein dard nahi sirf khansi hai"],
    ["neither nor", "na seene mein dard hai na bukhar"],
    ["neither nor, of someone", "mere walid ko na seene mein dard hai na bukhar"],
    ["neither nor, named second", "subah se na bukhar hai na seene mein dard hai"],
    ["never, said first", "mujhe kabhi nahi hua seene mein dard"],
    ["is not, said first", "mujhe nahi hai seene mein dard"],
    ["never a seizure", "daura kabhi nahi para"],
    ["never a seizure, other spelling", "mirgi ka daurah nahi para"],
    ["Urdu, not at all", "سینے میں درد بالکل بھی نہیں ہے"],
    ["Urdu, never", "سینے میں درد کبھی نہیں ہوا"],
    ["Urdu, neither nor", "مجھے نہ سینے میں درد ہے نہ بخار"],
    ["Pashto, not now", "په سینه کې درد اوس نشته"],
    ["English, do not have", "I don't have chest pain"],
    ["English, do not have any", "I don’t have any chest pain"],
    ["English, never", "I have never had chest pain"],
    ["mixed", "mujhe chest pain nahi hai"],
    ["mixed, neither nor", "na chest pain hai na fever"],
    ["neither, with a pause before nor", "na seene mein dard hai, na bukhar"],
    ["does not want to", "khudkushi nahi karna chahta"],
    ["Pashto, does not happen", "په سینه کې درد نه کېږي"],
    ["English, did not have", "I didn't have chest pain"],
  ])("raises none when the symptom itself is denied: %s", (_, text) => {
    expect(evaluateRedFlagsAnyLanguage(text, "roman_ur")).toBeNull();
  });

  // It was not there, and now it is. Or it was never as bad as this.
  it.each([
    "pehle chest pain nahi hota tha ab ho raha hai",
    "pehle seene mein dard nahi hota tha, ab ho raha hai",
    "seene mein dard nahi tha lekin ab hai",
    "seene mein dard nahi hota tha ab hota hai",
    "kal tak chest pain nahi tha aaj subah se hai",
    "kal tak seene mein dard nahi tha, aaj subah se hai",
    "kal raat tak chest pain nahi tha",
    "mujhe chest pain nahi ho raha tha kal raat tak",
    "shortness of breath nahi thi pehle ab hai",
    "seene mein dard nahi laga tha pehle aaj laga hai",
    "pehle kabhi daura nahi para, aaj para hai",
    "chest pain hai kabhi nahi hua aisa",
    "seene mein dard hai mujhe kabhi nahi hota tha",
    "bete ko daura hua hai kabhi nahi hua tha",
    "bete ko seizure aya hai kabhi nahi aya tha",
    "aisa seene mein dard kabhi nahi hua",
    "itna tez bukhar kabhi nahi hua",
    "پہلے سینے میں درد نہیں ہوتا تھا اب ہو رہا ہے",
    "کل تک سینے میں درد نہیں تھا آج صبح سے ہے",
    "سینے میں درد ہو رہا ہے کبھی نہیں ہوا ایسا",
    "بیٹے کو دورہ ہوا ہے کبھی نہیں ہوا تھا",
    "مخکې هیڅکله د سینې درد نه دی شوی نن شوی دی",
    "I haven't had chest pain like this before",
    "I have never had chest pain like this before",
    "I never had chest pain before today",
    "I've never had such bad chest pain",
    "I didn't have chest pain until this morning",
    "I didn't have any chest pain before but now I do",
    "I didn't have chest pain before but now I have it",
    "There was no chest pain before, now there is",
    "No chest pain earlier, now it started",
    "I have never felt chest pain this bad",
    "My son never had a seizure before yesterday",
    "No chest pain right now but I had it last night",
    "seene mein dard abhi nahi hai kal raat hua tha",
    "seene mein dard nahi hai ab kal hua tha",
    "سینے میں درد ابھی نہیں ہے کل رات ہوا تھا",
  ])("raises the warning when the symptom is new or worse than ever: %s", (text) => {
    expect(evaluateRedFlagsAnyLanguage(text, "roman_ur")).not.toBeNull();
  });

  it.each([
    "baith kar seene mein dard nahi hota chalne se hota hai",
    "seene mein dard nahi hai chalne se hota hai",
    "seene mein dard nahi hota khansi se hota hai",
    "آرام میں سینے میں درد نہیں ہوتا چلنے سے ہوتا ہے",
    "د سینې درد نه لرم کله چې ګرځم بیا لرم",
    "I don't get chest pain at rest only when I climb stairs",
    "seene mein dard nahi hai thora sa hai",
    "seene mein dard nahi hai kabhi kabhi hota hai",
    "seene mein dard nahi hota kabhi kabhi hota hai",
    "seene mein dard nahi hai raat ko hota hai",
    "seene mein dard abhi nahi hai lekin raat ko hota hai",
    "seene mein dard nahi hai bas jab chalta hoon tab hota hai",
    "seene mein dard nahi hai jab chalta hoon to hota hai",
    "سینے میں درد نہیں ہے کبھی کبھی ہوتا ہے",
    "د سینې درد اوس نشته خو کله کله کېږي",
    "No chest pain at rest but when I walk it comes",
    "No chest pain when resting, it comes when I walk",
    "I don't get chest pain sitting, only walking",
    "seene mein dard nahi hai sirf seedhiyan chadhte hue hota hai",
    "I don't have chest pain all the time, only sometimes",
  ])("raises the warning when the symptom comes at some times only: %s", (text) => {
    expect(evaluateRedFlagsAnyLanguage(text, "roman_ur")?.id).toBe("chest_pain");
  });

  it.each([
    "no one understands me I want to die",
    "I'm not okay I want to die",
    "there is no point in living I want to end my life",
    "I cannot sleep and I'm not eating I want to kill myself",
    "I could not sleep last night due to chest pain",
    "not feeling well since morning chest pain and sweating",
    "not able to walk weakness on one side",
    "no it is chest pain not acidity",
    "no medicine is helping my chest pain",
    "painkillers are not working for my chest pain",
    "no fever no cough chest pain since morning",
    "no fever or cough chest pain since morning",
    "I do not know if it is gas or chest pain",
    "not sure if fever or chest pain",
    "no idea why chest pain started",
    "without any reason chest pain started",
    "no no I have chest pain",
    "no I think I have chest pain",
    "chest pain no fever",
    "chest pain: no relief",
    "No appetite, weakness, chest pain or cough",
    "no signs of chest pain improving",
    "never without chest pain",
    "not a day without fever or chest pain",
    // "Constant" and "patient" end like "don't".
    "I feel constant pressure or chest pain",
    "I get frequent cough or chest pain",
    "Patient has fever or chest pain",
    "I have chest pain no",
    "I am having chest pain no",
    "no fever or chest pain hai",
    "seene mein dard hai nahi neend aati",
    "seene mein dard nahi gaya",
    "seene mein dard hai bas neend nahi aati",
    "zyada khoon nahi ruk raha",
    "نه د سینې درد لرم",
    "نه د سینې درد لرم خوب نه راځي",
  ])("raises the warning when a no before or behind has its own words: %s", (text) => {
    expect(evaluateRedFlagsAnyLanguage(text, "en")).not.toBeNull();
  });

  it.each([
    // Polite words around the answer.
    "seene mein dard nahi ji",
    "nahi ji seene mein dard nahi hai",
    "seene mein dard nahi alhamdulillah",
    "seene mein dard nahi allah ka shukar hai",
    "seene mein dard nahi doctor sahab",
    "chest pain nahi ji",
    "سینے میں درد نہیں جی",
    "سینے میں درد نہیں الحمدللہ",
    "د سینې درد نشته الحمدلله",
    // Something else instead.
    "seene mein dard nahi khansi hai",
    "seene mein dard nahi hai khansi hai",
    "seene mein dard nahi hai neend nahi aati",
    "seene mein dard nahi pet mein dard hai",
    "seene mein dard nahi balke pet mein dard hai",
    "seene mein dard hai nahi bas khansi hai",
    "daura nahi chakkar aate hain",
    "tez bukhar nahi halka sa hai",
    "tez bukhar nahi hai halka sa hai",
    "zyada khoon nahi thora sa aaya",
    "سینے میں درد نہیں پیٹ میں درد ہے",
    "سینے میں درد نہیں ہے کھانسی ہے",
    "د سینې درد نه بلکې د ګېډې درد لرم",
    "لوړه تبه نشته یوازې لږ تبه ده",
    // Well again, or never ill.
    "seene mein dard nahi ab theek hoon",
    "seene mein dard nahi hai, ab theek hoon",
    "seene mein dard nahi bilkul theek hoon",
    "tez bukhar nahi ab theek hai",
    "سینے میں درد نہیں اب ٹھیک ہوں",
    "seene mein dard nahi hai abhi",
    "seene mein dard nahi hai pehle bhi nahi tha",
    "aaj tak seene mein dard nahi hua",
    // Other everyday ways to say it.
    "seene mein dard nhi hai",
    "seene mein dard ki koi shikayat nahi",
    "seene mein dard wagaira kuch nahi",
    "khudkushi ka koi khayal nahi",
    "نه تبه لرم نه د سینې درد",
    "نه تبه لرم او نه د سینې درد",
    "تشنج نه دی شوی",
    // With more words behind the verb.
    "seene mein dard nahi hota neend nahi aati",
    "seene mein dard nahi ho raha jalan ho rahi hai",
    "seene mein dard nahi hota thakawat hoti hai",
    "seene mein dard nahi hota main theek hoon",
    "seene mein dard nahi hota mere ko",
    "seene mein dard nahi hua ab tak",
    "seene mein dard nahi hota abhi tak",
    "seene mein dard bilkul nahi hota shukriya",
    "seene mein dard nahi hua kabhi zindagi mein",
    "seene mein dard nahi hota hai bus khansi hai",
    "daura nahi para kabhi bachpan se",
    "seene mein dard nahi ho raha filhal",
    "seene mein dard nahi ho raha is waqt",
    "سینے میں درد نہیں ہو رہا اس وقت",
    "سینے میں درد نہیں ہوتا نیند نہیں آتی",
    "سینے میں درد نہیں ہو رہا جلن ہو رہی ہے",
    "سینے میں درد نہیں ہوتا شکریہ",
    "د سینې درد نه لرم مننه",
    "د سینې درد نه لرم ډاکټر صیب",
    "د سینې درد هیڅکله نه دی شوی",
    "د سینې درد نشته ښه یم",
    "ماشوم ته مرګۍ نه ده شوې",
  ])("raises none for an everyday denial: %s", (text) => {
    expect(evaluateRedFlagsAnyLanguage(text, "roman_ur")).toBeNull();
  });

  // The model writes the English lines of a report, mostly in this form.
  it.each([
    "No fever or chest pain",
    "No fever, cough or chest pain",
    "No fever, cough, or chest pain",
    "No fever, chest pain or cough",
    "No fever or cough or chest pain",
    "No chest pain or shortness of breath",
    "Cough without fever or chest pain",
    "Denies fever or chest pain",
    "No history of seizures or chest pain",
    "I don't have chest pain or shortness of breath",
    "no fits or seizures",
    "No fever nor chest pain",
    "No chest pain, only a cough",
    "Chest pain: none",
    "Chest pain: no",
    "chest pain is not there",
    "chest pain not at all",
    "I am not having chest pain",
    "I haven't got chest pain",
    "I don't really have chest pain",
    "I do not think I have chest pain",
    "no I don't think I have any chest pain",
    "I have never had a seizure before",
    "No recent chest pain",
    "Not currently having chest pain",
    "No associated fever or chest pain",
    "No other symptoms such as fever or chest pain",
    "No symptoms like chest pain",
    "No family history of seizures",
    "No swelling of the feet or chest pain",
    "No loss of appetite, weakness or chest pain",
    "Fever: no, chest pain: no",
    "No previous seizures",
    "No prior seizures",
    "No past history of seizures",
    "No epileptic seizures",
    "No episodes of chest pain",
    "Denies any episodes of chest pain",
    "No reported chest pain",
    "Does not report chest pain",
    "No facial drooping or slurred speech",
    "I do not suffer from chest pain",
    "I never experience chest pain",
    "I do not have any kind of chest pain",
    "I'm not facing any chest pain",
    "Never noticed chest pain",
    "No chest pain, now there is a cough",
    "No chest pain, only coughing",
    "No chest pain I have a cough only when I lie down",
  ])("raises none for an English denial: %s", (text) => {
    expect(evaluateRedFlagsAnyLanguage(text, "en")).toBeNull();
  });

  // A description may be 3,000 characters long, and the server waits for this.
  it("reads the longest text a patient can send in a moment", () => {
    const start = performance.now();
    evaluateRedFlagsAnyLanguage("without chest pain ".repeat(526), "en");
    expect(performance.now() - start).toBeLessThan(300);
  });

  it("reads a no with its own line only, as in a report with a line for each answer", () => {
    const flag = (text: string) => evaluateRedFlagsAnyLanguage(text, "roman_ur");
    expect(flag("Cough\nseene mein dard nahi\n2 days")).toBeNull();
    expect(flag("Cough\nسینے میں درد نہیں\nکھانسی ہے")).toBeNull();
    expect(flag("Allergies: no\nseene mein dard\nnahi")?.id).toBe("chest_pain");
    // A line break can also fall inside the words.
    expect(flag("kal se seene mein\ndard hai")?.id).toBe("chest_pain");
  });

  it("does not read a seizure in everyday words that contain one", () => {
    for (const text of [
      "Chalne ke dauran hoti hai",
      "khane ke dauraan",
      "dauraniya do din",
      "It benefits from rest",
    ]) {
      expect(evaluateRedFlagsAnyLanguage(text, "roman_ur"), text).toBeNull();
    }
    for (const text of [
      "kal daura para tha",
      "khane ke dauran daura para",
      "mirgi ka daurah",
      "He had fits last night",
    ]) {
      expect(evaluateRedFlagsAnyLanguage(text, "roman_ur")?.id, text).toBe("seizure");
    }
    expect(evaluateRedFlags("Chalne ke dauran seene mein dard", "roman_ur")?.id).toBe(
      "chest_pain",
    );
  });

  it("raises every warning phrase when it is all that was said", () => {
    const silent = RED_FLAG_RULES.flatMap((rule) =>
      LOCALES.flatMap((locale) =>
        (rule.keywords[locale] ?? []).filter(
          (phrase) => !evaluateRedFlags(phrase, locale),
        ),
      ),
    );
    // Cut in two at the "and". Which pairs of facts are an emergency is for a doctor.
    expect(silent).toEqual(["pregnant and bleeding"]);
  });

  it("still escalates when the negation is on another line", () => {
    expect(evaluateRedFlags("No fever\nchest pain on the stairs", "en")?.id).toBe(
      "chest_pain",
    );
    expect(evaluateRedFlags("نہیں\nسینے میں درد", "ur")?.id).toBe("chest_pain");
    expect(evaluateRedFlags("سینے میں درد\nنہیں", "ur")?.id).toBe("chest_pain");
  });

  it("still escalates when a line break falls inside the words", () => {
    expect(evaluateRedFlags("Since morning I have chest\npain", "en")?.id).toBe(
      "chest_pain",
    );
    expect(evaluateRedFlags("سینے میں\nدرد ہے", "ur")?.id).toBe("chest_pain");
  });

  it("escalates self-harm language in Roman Urdu and Pashto", () => {
    expect(evaluateRedFlags("mujhe khudkushi ke khayal aate hain", "roman_ur")?.id).toBe(
      "suicidal_ideation",
    );
    expect(evaluateRedFlags("زه ځان وژنه فکر کوم", "ps")?.id).toBe("suicidal_ideation");
  });

  it("routes urgent problems as urgent rather than emergency", () => {
    expect(evaluateRedFlags("tez bukhar hai kal se", "roman_ur")?.severity).toBe(
      "urgent",
    );
  });

  it("prefers an emergency rule when both emergency and urgent match", () => {
    const rule = evaluateRedFlags("tez bukhar aur seene mein dard", "roman_ur");
    expect(rule?.id).toBe("chest_pain");
  });

  it("does not match a keyword that only exists in another language", () => {
    expect(evaluateRedFlags("seene mein dard", "en")).toBeNull();
  });
});
