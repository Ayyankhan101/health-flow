import type { StoredLocale } from "../src/db/schema";
import type { SlotKey, SpecialtyName } from "../src/packages/clinical-protocol";

/**
 * The four fictional patients of `demo-records.ts`. Nobody here exists. The Urdu, Roman
 * Urdu and Pashto were not checked by a native speaker, and no doctor checked the
 * medical content: it only shows what a record looks like.
 */

/** What the patient said to a question, and the English line the doctor reads. */
type Answer = readonly [words: string, line: string];
type Line = readonly [value: string | number | string[], quote: string];

/** One run through the intake. */
export interface Telling {
  field: SpecialtyName;
  words: string;
  /** The words in English; left out when they are English already. */
  english?: string;
  /** What the reader files from the words. Each quote is an exact piece of them. */
  lines: Partial<Record<SlotKey, Line>>;
  /** In the order the field's questions are asked. */
  answers: readonly Answer[];
}

export interface Medicine {
  medicine: string;
  dose: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

/** A finished visit: everything after the intake is the fictional doctor's. */
export interface Visit extends Telling {
  daysAgo: number;
  /** Clinic time, on a 24-hour clock. */
  at: string;
  corrected?: { slot: SlotKey; value: string; reason: string };
  notes: string;
  assessment: string;
  followUp: string;
  prescription: readonly Medicine[];
}

export interface Story {
  email: string;
  locale: StoredLocale;
  fullName: string;
  dateOfBirth: string;
  gender: "female" | "male";
  knownConditions: string;
  /** Oldest first. */
  visits: readonly Visit[];
  cancelled: { field: SpecialtyName; daysAgo: number; at: string };
  coming: Telling & { inDays: number };
  /** Left after the last answer here. */
  unfinished: Telling;
}

const SARA: Story = {
  email: "record.en@demo.example.test",
  locale: "en",
  fullName: "Sara Malik",
  dateOfBirth: "1992-04-18",
  gender: "female",
  knownConditions: "None that I know of.",
  visits: [
    {
      field: "Dermatologist",
      daysAgo: 172,
      at: "11:00",
      words:
        "My hands have been itchy and red for about two weeks. It is worst between the fingers, maybe 5 out of 10. I take no medicines and I have no allergies that I know of.",
      lines: {
        chief_complaint: ["Itchy, red hands", "My hands have been itchy and red"],
        duration: ["About two weeks", "about two weeks"],
        severity: [5, "5 out of 10"],
        current_medicines: [["None"], "I take no medicines"],
        allergies: [["None known"], "I have no allergies that I know of"],
      },
      answers: [
        [
          "Both hands, mostly between the fingers. It has started on my wrists too.",
          "Both hands, mostly between the fingers; now also the wrists",
        ],
        [
          "It itches all day and burns when I wash the dishes.",
          "Itches all day, burns when washing dishes",
        ],
        [
          "It is redder than before. It has not bled.",
          "Redder than before, has not bled",
        ],
        [
          "Yes, we changed to a new dish soap about three weeks ago.",
          "New dish soap about three weeks ago",
        ],
        [
          "No, this is the first time for me, and nobody at home has it.",
          "First time, nobody at home has it",
        ],
      ],
      notes:
        "Dry, red skin between the fingers and on both wrists, shown on video. No open skin. It began about a week after a change of dish soap.",
      assessment: "Contact dermatitis of the hands, most likely from the new soap.",
      followUp:
        "Wear gloves for washing up and go back to the old soap. Visit again in two weeks if it is not better.",
      prescription: [
        {
          medicine: "Hydrocortisone cream 1%",
          dose: "Thin layer",
          frequency: "Twice a day",
          duration: "7 days",
          instructions: "On the red areas only",
        },
        {
          medicine: "Emollient cream",
          dose: "Generous layer",
          frequency: "After every hand wash",
          duration: "4 weeks",
        },
      ],
    },
    {
      field: "Dentist",
      daysAgo: 128,
      at: "15:20",
      words:
        "A tooth at the back hurts when I drink something cold. It started about ten days ago and it is around 4 out of 10. I had a filling there once.",
      lines: {
        chief_complaint: [
          "Back tooth hurts with cold drinks",
          "A tooth at the back hurts when I drink something cold",
        ],
        duration: ["About ten days", "about ten days ago"],
        severity: [4, "4 out of 10"],
        past_conditions: [["Filling in the same tooth"], "I had a filling there once"],
      },
      answers: [
        [
          "Lower right, the second tooth from the back.",
          "Lower right, second tooth from the back",
        ],
        [
          "Cold and sweet things hurt for a few seconds. Biting is fine.",
          "Cold and sweet things, for a few seconds; biting does not hurt",
        ],
        ["No swelling that I can see.", "No swelling seen"],
        [
          "A little when I brush, not every day.",
          "A little when brushing, not every day",
        ],
        [
          "About two years ago, for that filling.",
          "About two years ago, for the filling",
        ],
      ],
      notes:
        "Short pain with cold and sweet things on the lower right, in the tooth with the old filling. No swelling of the face on video.",
      assessment: "Sensitive tooth. The old filling may be worn.",
      followUp:
        "Have the filling checked at a dental clinic within two weeks, earlier if the pain stays or wakes you.",
      prescription: [
        {
          medicine: "Fluoride toothpaste for sensitive teeth",
          dose: "Pea-sized amount",
          frequency: "Twice a day",
          duration: "4 weeks",
          instructions: "Spit out, do not rinse",
        },
      ],
    },
    {
      field: "Neurologist",
      daysAgo: 83,
      at: "12:00",
      words:
        "I get headaches on one side of my head, and it has been like this for the last two months. Light bothers me and I feel sick with it. The pain is about 6 out of 10. I take nothing for it regularly.",
      lines: {
        chief_complaint: [
          "Headaches on one side of the head",
          "headaches on one side of my head",
        ],
        duration: ["Two months", "for the last two months"],
        severity: [6, "about 6 out of 10"],
        associated_symptoms: [
          ["Light is unpleasant", "Feels sick"],
          "Light bothers me and I feel sick with it",
        ],
        current_medicines: [["Nothing regularly"], "I take nothing for it regularly"],
      },
      answers: [
        [
          "About three times a week, and each one lasts a few hours.",
          "About three times a week, a few hours each time",
        ],
        ["No, nothing is weak or numb.", "No weakness or numbness"],
        [
          "I see small flashing spots just before it starts. My speech and balance are normal.",
          "Small flashing spots before it starts; speech and balance normal",
        ],
        ["No, I have never fainted.", "Never fainted"],
        [
          "Skipping lunch, and long days at the screen.",
          "Missed meals and long days at a screen",
        ],
      ],
      corrected: {
        slot: "neuro_how_often",
        value: "About three times a week, four to six hours each time",
        reason: "The patient gave the exact hours during the visit.",
      },
      notes:
        "Headaches on one side with flashing spots before them. Well between the headaches. Speech and movement normal on video.",
      assessment: "Migraine with aura.",
      followUp:
        "Keep a headache diary, eat at regular times and take breaks from the screen. Visit again in six weeks with the diary.",
      prescription: [
        {
          medicine: "Ibuprofen 400 mg",
          dose: "1 tablet",
          frequency: "At the start of a headache, once a day at most",
          duration: "6 weeks",
          instructions: "With food, on no more than 3 days a week",
        },
      ],
    },
    {
      field: "Gastroenterologist",
      daysAgo: 47,
      at: "16:00",
      words:
        "I have a burning feeling high in my belly after dinner. It has been going on for three weeks, around 4 out of 10. I sometimes take a tablet for my headaches.",
      lines: {
        chief_complaint: [
          "Burning high in the belly after dinner",
          "a burning feeling high in my belly after dinner",
        ],
        duration: ["Three weeks", "three weeks"],
        severity: [4, "around 4 out of 10"],
        current_medicines: [
          ["A tablet for headaches, sometimes"],
          "I sometimes take a tablet for my headaches",
        ],
      },
      answers: [
        [
          "High in the middle, about half an hour after I eat. Spicy food makes it worse.",
          "High in the middle, half an hour after eating, worse with spicy food",
        ],
        ["A little nausea, no vomiting.", "A little nausea, no vomiting"],
        ["No, that is the same as always.", "No change"],
        ["No, I have not seen any blood.", "No blood seen"],
        [
          "My weight is the same. I eat a bit less in the evening.",
          "Weight unchanged, eats a little less in the evening",
        ],
      ],
      notes:
        "Burning after evening meals, worse with spicy food and on days with the headache tablet. No weight loss and no blood.",
      assessment: "Acid reflux, made worse by the headache tablets.",
      followUp:
        "Eat smaller evening meals and do not lie down for three hours after them. Use the headache tablets as little as possible.",
      prescription: [
        {
          medicine: "Omeprazole 20 mg",
          dose: "1 capsule",
          frequency: "Once a day",
          duration: "4 weeks",
          instructions: "Before breakfast",
        },
      ],
    },
    {
      field: "General Physician",
      daysAgo: 16,
      at: "11:40",
      words:
        "I have been very tired for about a month, even after a full night of sleep. My stomach is much better. I have just finished the stomach capsules.",
      lines: {
        chief_complaint: [
          "Very tired, even after a full night of sleep",
          "very tired for about a month, even after a full night of sleep",
        ],
        duration: ["About a month", "about a month"],
        current_medicines: [
          ["Stomach capsules, just finished"],
          "I have just finished the stomach capsules",
        ],
      },
      answers: [
        ["No, I have no fever.", "No fever"],
        [
          "I eat well again and sleep eight hours. My weight is the same.",
          "Eats well, sleeps eight hours, weight unchanged",
        ],
        ["No, everyone else at home is fine.", "Nobody else at home"],
        [
          "It is worse in the afternoon. A short walk helps a little.",
          "Worse in the afternoon, a short walk helps a little",
        ],
        [
          "I still work, but I am slower and need more breaks.",
          "Still works, slower and with more breaks",
        ],
      ],
      notes:
        "Tired for about a month. No fever, eating and weight normal. Looks a little pale on video. The stomach is better since the last visit.",
      assessment: "Tiredness, cause not clear yet. Low iron is possible.",
      followUp:
        "Have a blood count and an iron test done at a laboratory, then visit again with the results.",
      prescription: [
        {
          medicine: "Multivitamin with iron",
          dose: "1 tablet",
          frequency: "Once a day",
          duration: "30 days",
          instructions: "After breakfast",
        },
      ],
    },
  ],
  cancelled: { field: "Gynecologist", daysAgo: 60, at: "15:00" },
  coming: {
    field: "General Physician",
    inDays: 9,
    words:
      "I have done the blood tests you asked for. I am a little less tired than two weeks ago, about 3 out of 10 now. I take the tablet every day after breakfast.",
    lines: {
      chief_complaint: [
        "Blood tests done, a little less tired",
        "I have done the blood tests you asked for. I am a little less tired",
      ],
      severity: [3, "about 3 out of 10 now"],
      current_medicines: [
        ["The prescribed tablet, every day"],
        "I take the tablet every day after breakfast",
      ],
    },
    answers: [
      ["No, I have had no fever at all.", "No fever"],
      ["All the same as last time.", "Unchanged since the last visit"],
      ["No, nobody has it.", "Nobody"],
      ["Going to bed earlier helps.", "Going to bed earlier helps"],
      [
        "I can do a full day again, with one break.",
        "Works a full day again, with one break",
      ],
    ],
  },
  unfinished: {
    field: "Dermatologist",
    words:
      "The itching on my hands is back since last weekend, but only on the right hand.",
    lines: {
      chief_complaint: [
        "Itching on the right hand is back",
        "The itching on my hands is back",
      ],
      duration: ["Since last weekend", "since last weekend"],
    },
    answers: [
      ["Only the right hand, between two fingers.", "Right hand, between two fingers"],
      ["It itches, it does not hurt.", "Itches, does not hurt"],
    ],
  },
};

const IMRAN: Story = {
  email: "record.ur@demo.example.test",
  locale: "ur",
  fullName: "Imran Qureshi",
  dateOfBirth: "1984-11-02",
  gender: "male",
  knownConditions: "High blood pressure since 2021.",
  visits: [
    {
      field: "General Physician",
      daysAgo: 165,
      at: "12:00",
      words:
        "مجھے تقریباً دو ہفتے سے کھانسی ہے، رات کو زیادہ ہوتی ہے۔ گلا بھی خراب رہتا ہے۔ میں روز بلڈ پریشر کی ایک گولی لیتا ہوں۔ کسی چیز سے الرجی نہیں ہے۔",
      english:
        "I have had a cough for about two weeks, it is worse at night. My throat is also sore. I take one blood pressure tablet every day. I am not allergic to anything.",
      lines: {
        chief_complaint: ["Cough, worse at night", "کھانسی ہے، رات کو زیادہ ہوتی ہے"],
        duration: ["About two weeks", "تقریباً دو ہفتے سے"],
        associated_symptoms: [["Sore throat"], "گلا بھی خراب رہتا ہے"],
        current_medicines: [
          ["One blood pressure tablet every day"],
          "میں روز بلڈ پریشر کی ایک گولی لیتا ہوں",
        ],
        allergies: [["None"], "کسی چیز سے الرجی نہیں ہے"],
      },
      answers: [
        [
          "پہلے دو دن ہلکا بخار تھا، اب نہیں ہے۔",
          "Mild fever on the first two days, none now",
        ],
        [
          "کھانا ٹھیک ہے، لیکن کھانسی سے نیند خراب ہوتی ہے۔ وزن وہی ہے۔",
          "Eats well, the cough disturbs sleep, weight unchanged",
        ],
        [
          "جی، بیٹے کو بھی پچھلے ہفتے کھانسی تھی۔",
          "Yes, the son also had a cough last week",
        ],
        [
          "گرم چائے سے آرام آتا ہے، ٹھنڈی ہوا سے بڑھ جاتی ہے۔",
          "Better with hot tea, worse in cold air",
        ],
        ["نہیں، میں دکان پر جا رہا ہوں۔", "No, still goes to the shop"],
      ],
      notes:
        "Dry cough after a mild fever. Speaks in full sentences on video, breathing calm. The son had the same a week earlier.",
      assessment: "Cough after a cold.",
      followUp:
        "Warm drinks and rest. Visit again in ten days if the cough is still there, earlier if the fever comes back.",
      prescription: [
        {
          medicine: "Paracetamol 500 mg",
          dose: "1 tablet",
          frequency: "Up to three times a day, if needed",
          duration: "3 days",
        },
        {
          medicine: "Honey and lemon syrup",
          dose: "10 ml",
          frequency: "At bedtime",
          duration: "7 days",
        },
      ],
    },
    {
      field: "Dentist",
      daysAgo: 120,
      at: "14:40",
      words:
        "دو مہینے سے برش کرتے وقت مسوڑھوں سے خون آتا ہے۔ درد نہیں ہے، لیکن منہ سے بو آتی ہے۔",
      english:
        "For two months my gums have bled when I brush. There is no pain, but my mouth smells.",
      lines: {
        chief_complaint: [
          "Gums bleed when brushing",
          "برش کرتے وقت مسوڑھوں سے خون آتا ہے",
        ],
        duration: ["Two months", "دو مہینے سے"],
        associated_symptoms: [["Bad breath"], "منہ سے بو آتی ہے"],
      },
      answers: [
        ["نیچے سامنے کے دانتوں کے پاس زیادہ ہے۔", "Mostly by the lower front teeth"],
        [
          "نہیں، ٹھنڈے گرم یا چبانے سے درد نہیں ہوتا۔",
          "No pain with cold, hot or biting",
        ],
        [
          "مسوڑھے تھوڑے سوجے ہوئے ہیں، چہرہ ٹھیک ہے۔",
          "Gums slightly swollen, face normal",
        ],
        ["جی، تقریباً ہر بار برش کرنے پر۔", "Yes, almost every time when brushing"],
        ["چار سال پہلے، ایک دانت نکلوایا تھا۔", "Four years ago, a tooth was taken out"],
      ],
      notes:
        "Red, slightly swollen gums at the lower front teeth, shown on video. No swelling of the face.",
      assessment: "Inflamed gums (gingivitis).",
      followUp:
        "Have the teeth cleaned at a dental clinic within a month. Brush gently twice a day with a soft brush.",
      prescription: [
        {
          medicine: "Chlorhexidine mouthwash 0.2%",
          dose: "10 ml",
          frequency: "Twice a day",
          duration: "7 days",
          instructions: "Rinse for one minute, do not swallow",
        },
      ],
    },
    {
      field: "Cardiologist",
      daysAgo: 75,
      at: "10:40",
      words:
        "تین ہفتے سے سیڑھیاں چڑھتے وقت دل بہت تیز دھڑکتا ہے۔ چند منٹ بیٹھنے سے ٹھیک ہو جاتا ہے۔ بلڈ پریشر کی گولی روز لیتا ہوں۔",
      english:
        "For three weeks my heart has been beating very fast when I climb stairs. It settles when I sit for a few minutes. I take the blood pressure tablet every day.",
      lines: {
        chief_complaint: [
          "Heart beats very fast when climbing stairs",
          "سیڑھیاں چڑھتے وقت دل بہت تیز دھڑکتا ہے",
        ],
        duration: ["Three weeks", "تین ہفتے سے"],
        current_medicines: [
          ["Blood pressure tablet every day"],
          "بلڈ پریشر کی گولی روز لیتا ہوں",
        ],
      },
      answers: [
        [
          "صرف چلنے یا سیڑھیاں چڑھنے سے، آرام میں نہیں۔",
          "Only when walking or climbing stairs, not at rest",
        ],
        [
          "سیڑھیوں پر تھوڑا سانس پھولتا ہے، لیٹنے پر نہیں۔",
          "A little out of breath on stairs, not when lying flat",
        ],
        ["تیز ہوتی ہے، لیکن ایک جیسی چلتی ہے۔", "Fast but even"],
        ["نہیں، پاؤں نہیں سوجتے۔", "No, the feet do not swell"],
        [
          "والد کو ساٹھ سال کی عمر میں دل کی تکلیف ہوئی تھی۔",
          "The father had heart trouble at the age of sixty",
        ],
      ],
      corrected: {
        slot: "card_family",
        value: "The father had a heart operation at the age of sixty",
        reason: "The patient explained during the visit what the trouble was.",
      },
      notes:
        "Fast, even heartbeat with effort, none at rest. Blood pressure measured at home over a week: 148 over 92 on average.",
      assessment: "Fast heartbeat with effort. Blood pressure not yet well controlled.",
      followUp:
        "Have an ECG and a blood test done this week. Visit again in two weeks with the results.",
      prescription: [
        {
          medicine: "Amlodipine 5 mg",
          dose: "1 tablet",
          frequency: "Once a day",
          duration: "30 days",
          instructions: "In the morning, in place of the earlier tablet",
        },
      ],
    },
    {
      field: "Gastroenterologist",
      daysAgo: 30,
      at: "13:20",
      words:
        "کھانے کے بعد پیٹ پھول جاتا ہے اور گیس بنتی ہے۔ ایک مہینے سے ایسا ہے، تکلیف 10 میں سے 3 ہے۔",
      english:
        "After eating my belly swells up and I get gas. It has been like this for a month, the discomfort is 3 out of 10.",
      lines: {
        chief_complaint: [
          "Bloated belly and gas after eating",
          "کھانے کے بعد پیٹ پھول جاتا ہے اور گیس بنتی ہے",
        ],
        duration: ["One month", "ایک مہینے سے"],
        severity: [3, "10 میں سے 3"],
      },
      answers: [
        [
          "پورے پیٹ میں، خاص طور پر رات کے کھانے کے بعد۔",
          "The whole belly, mostly after dinner",
        ],
        ["متلی کبھی کبھی ہوتی ہے، الٹی نہیں ہوئی۔", "Nausea sometimes, no vomiting"],
        ["کبھی کبھی قبض رہتی ہے۔", "Constipation now and then"],
        ["نہیں، خون کبھی نہیں دیکھا۔", "No, never seen blood"],
        ["وزن وہی ہے اور بھوک بھی ٹھیک لگتی ہے۔", "Weight unchanged, hungry as usual"],
      ],
      notes:
        "Bloating after large evening meals, constipation now and then. No weight loss and no blood.",
      assessment: "Indigestion with constipation.",
      followUp:
        "Drink more water, eat more fibre and smaller evening meals. Visit again in a month if it stays.",
      prescription: [
        {
          medicine: "Ispaghula husk",
          dose: "1 sachet",
          frequency: "Once a day",
          duration: "2 weeks",
          instructions: "In a full glass of water, in the evening",
        },
      ],
    },
  ],
  cancelled: { field: "Dermatologist", daysAgo: 100, at: "14:00" },
  coming: {
    field: "General Physician",
    inDays: 12,
    words:
      "تین دن سے کمر کے نچلے حصے میں درد ہے۔ دکان میں بھاری ڈبہ اٹھایا تھا۔ درد 10 میں سے 4 ہے۔",
    english:
      "For three days I have had pain in my lower back. I lifted a heavy box in the shop. The pain is 4 out of 10.",
    lines: {
      chief_complaint: [
        "Lower back pain after lifting a heavy box",
        "کمر کے نچلے حصے میں درد ہے۔ دکان میں بھاری ڈبہ اٹھایا تھا",
      ],
      duration: ["Three days", "تین دن سے"],
      severity: [4, "10 میں سے 4"],
    },
    answers: [
      ["نہیں، بخار نہیں ہے۔", "No fever"],
      [
        "کھانا اور وزن ٹھیک ہیں، رات کو کروٹ بدلنے پر آنکھ کھل جاتی ہے۔",
        "Eating and weight normal, wakes when turning over at night",
      ],
      ["نہیں، گھر میں کسی کو نہیں۔", "No, nobody at home"],
      [
        "لیٹنے سے آرام ملتا ہے، جھکنے سے بڑھتا ہے۔",
        "Better when lying down, worse when bending",
      ],
      [
        "دکان جاتا ہوں، لیکن سامان نہیں اٹھا سکتا۔",
        "Goes to the shop but cannot lift goods",
      ],
    ],
  },
  unfinished: {
    field: "Cardiologist",
    words: "نئی گولی کے بعد دل کی دھڑکن بہتر ہے، لیکن شام کو پاؤں تھوڑے سوج جاتے ہیں۔",
    lines: {
      chief_complaint: [
        "Heartbeat better with the new tablet, feet swell a little in the evening",
        "دل کی دھڑکن بہتر ہے، لیکن شام کو پاؤں تھوڑے سوج جاتے ہیں",
      ],
    },
    answers: [
      ["شام کو، جب دن بھر کھڑا رہا ہوں۔", "In the evening, after standing all day"],
      ["نہیں، سانس ٹھیک ہے۔", "No, breathing is fine"],
    ],
  },
};

const NADIA: Story = {
  email: "record.roman@demo.example.test",
  locale: "roman_ur",
  fullName: "Nadia Baig",
  dateOfBirth: "1996-06-09",
  gender: "female",
  knownConditions: "",
  visits: [
    {
      field: "Gynecologist",
      daysAgo: 158,
      at: "11:00",
      words:
        "Mere periods teen mahine se theek waqt par nahi aa rahe. Kabhi do hafte pehle aate hain, kabhi das din late. Pet mein halka dard rehta hai. Koi dawai nahi le rahi.",
      english:
        "For three months my periods have not come on time. Sometimes they come two weeks early, sometimes ten days late. I have mild pain in my belly. I am not taking any medicine.",
      lines: {
        chief_complaint: [
          "Periods not on time",
          "Mere periods teen mahine se theek waqt par nahi aa rahe",
        ],
        duration: ["Three months", "teen mahine se"],
        associated_symptoms: [
          ["Mild pain in the belly"],
          "Pet mein halka dard rehta hai",
        ],
        current_medicines: [["None"], "Koi dawai nahi le rahi"],
      },
      answers: [
        ["Taqreeban teen hafte pehle shuru hue thay.", "Started about three weeks ago"],
        [
          "Pehle bilkul regular thay, paanch din rehte thay. Ab kabhi teen din, kabhi aath din.",
          "Used to be regular, five days; now between three and eight days",
        ],
        [
          "Nahi, main pregnant nahi hoon. Test bhi kiya tha.",
          "Not pregnant, a test was done",
        ],
        ["Nahi, aisa kuch nahi hai.", "Nothing unusual"],
        [
          "Aik dafa, beti chaar saal ki hai. Koi masla nahi hua tha.",
          "Once, the daughter is four years old, no problems",
        ],
      ],
      notes:
        "Irregular periods for three months, regular before that. Pregnancy test at home was negative. New job with night shifts since spring.",
      assessment: "Irregular periods, possibly linked to stress and night shifts.",
      followUp:
        "Have a hormone blood test and an ultrasound done. Write down the dates of the next two periods and visit again with them.",
      prescription: [
        {
          medicine: "Mefenamic acid 500 mg",
          dose: "1 tablet",
          frequency: "Up to three times a day, on painful days",
          duration: "3 days",
          instructions: "After food",
        },
      ],
    },
    {
      field: "Dermatologist",
      daysAgo: 110,
      at: "13:00",
      words:
        "Chehre par daane nikal aaye hain, khaas taur par thori aur gaalon par. Taqreeban chhe hafte ho gaye hain.",
      english:
        "I have got pimples on my face, mostly on the chin and cheeks. It has been about six weeks.",
      lines: {
        chief_complaint: [
          "Pimples on the face, mostly chin and cheeks",
          "Chehre par daane nikal aaye hain, khaas taur par thori aur gaalon par",
        ],
        duration: ["About six weeks", "Taqreeban chhe hafte"],
      },
      answers: [
        [
          "Thori aur dono gaalon par, ab mathay par bhi aa rahe hain.",
          "Chin and both cheeks, now also the forehead",
        ],
        [
          "Kharish nahi hai, lekin dabane se dard hota hai.",
          "No itching, hurts when pressed",
        ],
        [
          "Kuch baray ho gaye hain aur laal hain. Khoon nahi nikla.",
          "Some are bigger and red, have not bled",
        ],
        [
          "Ji, do mahine pehle nayi cream shuru ki thi.",
          "Yes, a new cream started two months ago",
        ],
        [
          "School ke zamane mein thay, phir khatam ho gaye thay.",
          "Had them in the school years, then they went away",
        ],
      ],
      notes:
        "Red spots on chin, cheeks and forehead, a few of them deep, shown on video. They began after a new face cream.",
      assessment: "Acne, made worse by an oily cream.",
      followUp:
        "Stop the new cream and use a mild face wash twice a day. Visit again in eight weeks.",
      prescription: [
        {
          medicine: "Benzoyl peroxide gel 2.5%",
          dose: "Thin layer",
          frequency: "Once a day, at night",
          duration: "8 weeks",
          instructions: "It can dry the skin; use it every second day if it burns",
        },
      ],
    },
    {
      field: "Neurologist",
      daysAgo: 64,
      at: "12:00",
      words:
        "Sar mein bhaari pan aur dard rehta hai. Das din se hai. Dard 10 mein se 5 hai.",
      english:
        "My head feels heavy and aches. It has been ten days. The pain is 5 out of 10.",
      lines: {
        chief_complaint: ["Heavy, aching head", "Sar mein bhaari pan aur dard rehta hai"],
        duration: ["Ten days", "Das din se"],
        severity: [5, "10 mein se 5"],
      },
      answers: [
        [
          "Din mein do teen dafa, har dafa aik ghanta rehta hai.",
          "Two or three times a day, one hour each time",
        ],
        ["Nahi, haath paon theek hain.", "No, arms and legs are fine"],
        [
          "Nazar theek hai. Bolne aur chalne mein bhi koi farq nahi.",
          "Sight is fine, no change in speech or walking",
        ],
        ["Nahi, kabhi behosh nahi hui.", "Never fainted"],
        [
          "Kam neend aur laptop par lambay kaam se.",
          "Little sleep and long work on the laptop",
        ],
      ],
      corrected: {
        slot: "neuro_how_often",
        value: "Once or twice a day, up to two hours each time",
        reason: "Counted again together with the patient during the visit.",
      },
      notes:
        "Pressure on both sides of the head at the end of the working day. Sight, speech and movement normal on video.",
      assessment: "Tension headache.",
      followUp:
        "Take a break from the screen every hour and sleep seven to eight hours. Visit again if it changes or has not settled in three weeks.",
      prescription: [
        {
          medicine: "Paracetamol 500 mg",
          dose: "1 tablet",
          frequency: "Up to three times a day, if needed",
          duration: "5 days",
        },
      ],
    },
    {
      field: "General Physician",
      daysAgo: 22,
      at: "10:40",
      words:
        "Gala kharab hai aur halka bukhar hai. Kal raat se jism mein bhi dard hai. Teen din ho gaye hain.",
      english:
        "My throat is sore and I have a mild fever. Since last night my body aches too. It has been three days.",
      lines: {
        chief_complaint: [
          "Sore throat and mild fever",
          "Gala kharab hai aur halka bukhar hai",
        ],
        duration: ["Three days", "Teen din ho gaye hain"],
        associated_symptoms: [
          ["Body aches since last night"],
          "Kal raat se jism mein bhi dard hai",
        ],
      },
      answers: [
        [
          "Ji, 100 tak jata hai, shaam ko zyada hota hai.",
          "Yes, up to 100, higher in the evening",
        ],
        [
          "Nigalne mein takleef hai, is liye kam kha rahi hoon. Neend theek hai.",
          "Eats less because swallowing hurts, sleep is fine",
        ],
        [
          "Daftar mein do logon ko yehi hai.",
          "Yes, two people at the office have the same",
        ],
        [
          "Garam pani ke gharare se aaram milta hai.",
          "Better after gargling with warm water",
        ],
        ["Ji, do din se chutti par hoon.", "Yes, off work for two days"],
      ],
      notes:
        "Sore throat with a mild fever for three days. Throat red on video, no white spots. Drinks well.",
      assessment: "Sore throat, most likely from a virus.",
      followUp:
        "Rest, warm drinks and salt water gargles. Visit again if the fever lasts more than three more days.",
      prescription: [
        {
          medicine: "Paracetamol 500 mg",
          dose: "1 tablet",
          frequency: "Every eight hours, if there is fever",
          duration: "3 days",
        },
        {
          medicine: "Throat lozenges",
          dose: "1 lozenge",
          frequency: "Up to four times a day",
          duration: "3 days",
        },
      ],
    },
  ],
  cancelled: { field: "Dentist", daysAgo: 90, at: "16:00" },
  coming: {
    field: "General Physician",
    inDays: 8,
    words:
      "Gala theek ho gaya hai lekin khansi abhi baqi hai. Do hafte ho gaye hain. Raat ko barh jati hai.",
    english:
      "My throat is fine now but the cough is still there. It has been two weeks. It gets worse at night.",
    lines: {
      chief_complaint: ["Cough is still there, worse at night", "khansi abhi baqi hai"],
      duration: ["Two weeks", "Do hafte ho gaye hain"],
    },
    answers: [
      ["Nahi, ab bukhar nahi hota.", "No fever now"],
      [
        "Khana theek hai, khansi se neend kharab hoti hai.",
        "Eats well, the cough disturbs sleep",
      ],
      ["Behan ko bhi thori khansi hai.", "Yes, the sister also has a slight cough"],
      ["Shehad aur garam pani se behtar hoti hai.", "Better with honey and warm water"],
      ["Nahi, daftar ja rahi hoon.", "No, goes to the office"],
    ],
  },
  unfinished: {
    field: "Gynecologist",
    words: "Ab periods behtar hain lekin is dafa dard zyada tha. Do din tak raha.",
    lines: {
      chief_complaint: [
        "Periods better, but more pain this time",
        "Ab periods behtar hain lekin is dafa dard zyada tha",
      ],
      duration: ["Two days", "Do din tak raha"],
    },
    answers: [
      ["Paanch din pehle shuru hue thay.", "Started five days ago"],
      [
        "Pichle do mahine se theek waqt par aa rahe hain.",
        "On time for the last two months",
      ],
    ],
  },
};

/** A child; the mother or father writes. */
const ZARAK: Story = {
  email: "record.ps@demo.example.test",
  locale: "ps",
  fullName: "Zarak Afridi",
  dateOfBirth: "2020-03-14",
  gender: "male",
  knownConditions: "Dry, itchy skin as a baby.",
  visits: [
    {
      field: "Pediatrician",
      daysAgo: 150,
      at: "11:20",
      words: "زما زوی درې ورځې کېږي چې ټوخی کوي او پوزه یې بهېږي. خوراک یې هم کم شوی دی.",
      english:
        "My son has been coughing for three days and his nose is running. He also eats less.",
      lines: {
        chief_complaint: ["Cough and runny nose", "ټوخی کوي او پوزه یې بهېږي"],
        duration: ["Three days", "درې ورځې کېږي"],
        associated_symptoms: [["Eats less"], "خوراک یې هم کم شوی دی"],
      },
      answers: [
        ["هغه شپږ کلن دی، وزن یې شل کیلو دی.", "Six years old, 20 kg"],
        ["اوبه ښه څښي، خو ډوډۍ کمه خوري.", "Drinks well, eats less"],
        ["هو، لکه د پخوا په شان.", "Yes, as before"],
        ["هو، ټول واکسینونه یې شوي دي.", "Yes, all vaccinations were given"],
        [
          "نه، لوبې کوي، خو د شپې د ټوخي له امله ویښېږي.",
          "No, plays as usual, but the cough wakes him at night",
        ],
      ],
      notes:
        "Runny nose and cough for three days. Active on video, breathing calm, drinks well.",
      assessment: "Common cold.",
      followUp:
        "Give plenty to drink. Visit again if there is fever for more than two days, and at once if the breathing gets fast.",
      prescription: [
        {
          medicine: "Saline nose drops",
          dose: "2 drops in each side",
          frequency: "Three times a day",
          duration: "5 days",
        },
      ],
    },
    {
      field: "Dermatologist",
      daysAgo: 105,
      at: "15:00",
      words: "زما د زوی په څنګلو او زنګنو کې پوستکی وچ دی او خارښت کوي. یوه میاشت کېږي.",
      english:
        "The skin on my son's elbows and knees is dry and itches. It has been one month.",
      lines: {
        chief_complaint: [
          "Dry, itchy skin on the elbows and knees",
          "په څنګلو او زنګنو کې پوستکی وچ دی او خارښت کوي",
        ],
        duration: ["One month", "یوه میاشت کېږي"],
      },
      answers: [
        [
          "په دواړو څنګلو او د زنګنو شاته. نور نه خپرېږي.",
          "Both elbows and behind the knees, not spreading",
        ],
        ["د شپې ډېر خارښت کوي.", "Itches a lot at night"],
        ["یو څه سور شوی دی، خو وینه یې نه ده کړې.", "A little red, has not bled"],
        ["نه، هماغه پخوانی صابون دی.", "No, the same soap as before"],
        [
          "هو، په کوچنیوالي کې یې هم و. پلار یې هم دا ستونزه لرله.",
          "Yes, as a baby too; the father also had it",
        ],
      ],
      notes:
        "Dry, red patches in the folds of both elbows and behind the knees, shown on video. Scratch marks, no open skin.",
      assessment: "Eczema.",
      followUp:
        "Short, lukewarm baths with unscented soap, and cream straight after the bath. Visit again in four weeks.",
      prescription: [
        {
          medicine: "Emollient cream",
          dose: "Generous layer",
          frequency: "Three times a day",
          duration: "4 weeks",
        },
        {
          medicine: "Hydrocortisone cream 1%",
          dose: "Thin layer",
          frequency: "Once a day",
          duration: "5 days",
          instructions: "On the red patches only",
        },
      ],
    },
    {
      field: "Dentist",
      daysAgo: 58,
      at: "16:20",
      words: "زما د زوی غاښ درد کوي کله چې خواږه خوري. یوه اوونۍ کېږي.",
      english: "My son's tooth hurts when he eats sweet things. It has been one week.",
      lines: {
        chief_complaint: [
          "Tooth hurts with sweet things",
          "غاښ درد کوي کله چې خواږه خوري",
        ],
        duration: ["One week", "یوه اوونۍ کېږي"],
      },
      answers: [
        ["په ښي لوري کې لاندې شاتنی غاښ.", "Lower right back tooth"],
        [
          "له خوږو او یخو اوبو سره، د ژوولو پر وخت لږ.",
          "Sweet things and cold water, a little when chewing",
        ],
        ["نه، مخ یې نه دی پړسېدلی.", "No, the face is not swollen"],
        ["نه، د برش پر وخت وینه نه راځي.", "No bleeding when brushing"],
        ["تر اوسه د غاښونو ډاکټر ته نه دی تللی.", "Has not been to a dentist yet"],
      ],
      corrected: {
        slot: "dent_where",
        value: "Lower left back tooth",
        reason: "The child pointed to it on video: it is on the left side.",
      },
      notes: "Brown spot on a lower back milk tooth, shown on video. No swelling.",
      assessment: "Tooth decay in a milk tooth.",
      followUp:
        "Have it filled by a dentist for children within two weeks. Help with brushing twice a day, sweets only with meals.",
      prescription: [
        {
          medicine: "Paracetamol syrup 250 mg in 5 ml",
          dose: "5 ml",
          frequency: "Up to three times a day, if it hurts",
          duration: "3 days",
        },
      ],
    },
    {
      field: "General Physician",
      daysAgo: 19,
      at: "12:20",
      words:
        "زوی مې سهار د ښوونځي نه مخکې د نس درد لري. دوه اوونۍ کېږي. د رخصتۍ په ورځ نه وي.",
      english:
        "My son has tummy pain in the morning before school. It has been two weeks. It is not there on holidays.",
      lines: {
        chief_complaint: [
          "Tummy pain in the morning before school",
          "سهار د ښوونځي نه مخکې د نس درد لري",
        ],
        duration: ["Two weeks", "دوه اوونۍ کېږي"],
      },
      answers: [
        ["نه، تبه یې نه وه.", "No fever"],
        [
          "د غرمې او شپې ښه خوري، خو سهار هیڅ نه خوري.",
          "Eats well at noon and at night, nothing in the morning",
        ],
        ["نه، په کور کې بل څوک نه لري.", "No, nobody else at home"],
        ["کله چې له ښوونځي راشي، ښه وي.", "Better once back from school"],
        ["دوه ورځې ښوونځي ته نه دی تللی.", "Missed school on two days"],
      ],
      notes:
        "Tummy pain on school mornings only, none on holidays. Growing well and playing as usual. New class since this term.",
      assessment: "Tummy aches, most likely from worry about school.",
      followUp:
        "Talk with the class teacher, offer a small breakfast, keep the same bedtime every day. Visit again in three weeks.",
      prescription: [
        {
          medicine: "Vitamin D drops",
          dose: "400 IU",
          frequency: "Once a day",
          duration: "8 weeks",
          instructions: "For the winter months",
        },
      ],
    },
  ],
  cancelled: { field: "Pediatrician", daysAgo: 80, at: "10:20" },
  coming: {
    field: "General Physician",
    inDays: 10,
    words:
      "زما د زوی د نس درد اوس کم دی، په اوونۍ کې یو ځل وي. له ښوونکي سره مو خبرې وکړې.",
    english:
      "My son's tummy pain is less now, it comes once a week. We talked to the teacher.",
    lines: {
      chief_complaint: [
        "Tummy pain less often, now once a week",
        "د نس درد اوس کم دی، په اوونۍ کې یو ځل وي",
      ],
    },
    answers: [
      ["نه، تبه نه لري.", "No fever"],
      ["اوس سهار لږه ډوډۍ خوري.", "Now eats a little in the morning"],
      ["نه، بل څوک نه دی ناروغ.", "No, nobody else is ill"],
      ["کله چې وختي ویده شي، ښه وي.", "Better after going to bed early"],
      ["نه، هره ورځ ښوونځي ته ځي.", "No, goes to school every day"],
    ],
  },
  unfinished: {
    field: "Pediatrician",
    words: "له پرون راهیسې یې پوزه بهېږي او لږ ټوخی لري.",
    lines: {
      chief_complaint: ["Runny nose and a slight cough", "پوزه بهېږي او لږ ټوخی لري"],
      duration: ["Since yesterday", "له پرون راهیسې"],
    },
    answers: [
      ["شپږ کلن دی، یوویشت کیلو.", "Six years old, 21 kg"],
      ["هو، ښه خوري او څښي.", "Yes, eats and drinks well"],
    ],
  },
};

export const STORIES: readonly Story[] = [SARA, IMRAN, NADIA, ZARAK];
