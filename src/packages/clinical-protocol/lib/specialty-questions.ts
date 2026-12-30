/**
 * The questions each type of doctor wants answered, asked after the first description.
 *
 * To change a field's questions: edit its rows here in all four languages, raise
 * BANK_VERSION, and set the field back to unreviewed in bank-meta.ts. Run
 * `npm run review:sheet` for the page the doctor checks.
 *
 * A key says what the question asks and is never reused: stored answers point at
 * it. To replace a question, mark the old row `retired: true` and add a new one.
 */

interface QuestionText {
  en: string;
  ur: string;
  roman_ur: string;
  ps: string;
}

interface Question<Key extends string = string> {
  key: Key;
  /** Also the label of the answer in the summary. */
  text: QuestionText;
  /** No longer asked. Kept so that older reports can still name the answer. */
  retired?: boolean;
}

interface QuestionSet<Name extends string = string, Key extends string = string> {
  /** The doctor's field, exactly as stored on the doctor's profile. */
  specialty: Name;
  questions: readonly Question<Key>[];
}

const SETS = [
  {
    specialty: "General Physician",
    questions: [
      {
        key: "gp_fever",
        text: {
          en: "Do you have a fever? If yes, how high is it?",
          ur: "کیا آپ کو بخار ہے؟ اگر ہاں، تو کتنا ہے؟",
          roman_ur: "Kya aap ko bukhar hai? Agar haan, to kitna hai?",
          ps: "ایا تبه لرئ؟ که هو، څومره ده؟",
        },
      },
      {
        key: "gp_eating_sleep_weight",
        text: {
          en: "Has your eating, sleep or weight changed?",
          ur: "کیا آپ کی بھوک، نیند یا وزن میں کوئی تبدیلی آئی ہے؟",
          roman_ur: "Kya aap ki bhook, neend ya wazan mein koi tabdeeli aayi hai?",
          ps: "ایا ستاسو په خوراک، خوب یا وزن کې بدلون راغلی دی؟",
        },
      },
      {
        key: "gp_others_with_same",
        text: {
          en: "Does anyone near you have the same problem?",
          ur: "کیا آپ کے آس پاس کسی اور کو بھی یہی تکلیف ہے؟",
          roman_ur: "Kya aap ke aas paas kisi aur ko bhi yehi takleef hai?",
          ps: "ایا ستاسو شاوخوا بل چا ته هم همدا ستونزه شته؟",
        },
      },
      {
        key: "gp_better_or_worse",
        text: {
          en: "What makes it better or worse?",
          ur: "کس چیز سے تکلیف کم یا زیادہ ہوتی ہے؟",
          roman_ur: "Kis cheez se takleef kam ya zyada hoti hai?",
          ps: "په کوم شي سره ستونزه کمیږي یا زیاتیږي؟",
        },
      },
      {
        key: "gp_daily_work",
        text: {
          en: "Does it stop you from doing your daily work?",
          ur: "کیا اس کی وجہ سے روزمرہ کے کام رک جاتے ہیں؟",
          roman_ur: "Kya is ki wajah se rozmarra ke kaam ruk jate hain?",
          ps: "ایا د دې له امله ستاسو ورځني کارونه بندیږي؟",
        },
      },
    ],
  },
  {
    specialty: "Dermatologist",
    questions: [
      {
        key: "derm_where_spreading",
        text: {
          en: "Where on the body is it, and is it spreading?",
          ur: "یہ جسم پر کہاں ہے، اور کیا یہ پھیل رہا ہے؟",
          roman_ur: "Ye jism par kahan hai, aur kya ye phail raha hai?",
          ps: "دا د بدن په کومه برخه کې دی، او ایا خپریږي؟",
        },
      },
      {
        key: "derm_itch_hurt_burn",
        text: {
          en: "Does it itch, hurt or burn?",
          ur: "کیا اس میں خارش، درد یا جلن ہوتی ہے؟",
          roman_ur: "Kya is mein kharish, dard ya jalan hoti hai?",
          ps: "ایا خارښ، درد یا سوځېدل لري؟",
        },
      },
      {
        key: "derm_size_colour_bled",
        text: {
          en: "Has it changed in size or colour, or bled?",
          ur: "کیا اس کا سائز یا رنگ بدلا ہے، یا اس سے خون نکلا ہے؟",
          roman_ur: "Kya is ka size ya rang badla hai, ya is se khoon nikla hai?",
          ps: "ایا اندازه یا رنګ یې بدل شوی، یا وینه ترې راغلې ده؟",
        },
      },
      {
        key: "derm_new_products",
        text: {
          en: "Did you use any new soap, cream or food before it began?",
          ur: "کیا یہ شروع ہونے سے پہلے کوئی نیا صابن، کریم یا کھانا استعمال کیا تھا؟",
          roman_ur:
            "Kya ye shuru hone se pehle koi naya sabun, cream ya khana istemal kiya tha?",
          ps: "ایا د دې له پیل مخکې مو کوم نوی صابون، کریم یا خواړه کارولي وو؟",
        },
      },
      {
        key: "derm_had_before",
        text: {
          en: "Have you or anyone at home had this before?",
          ur: "کیا آپ کو یا گھر میں کسی کو پہلے بھی یہ ہوا ہے؟",
          roman_ur: "Kya aap ko ya ghar mein kisi ko pehle bhi ye hua hai?",
          ps: "ایا تاسو یا په کور کې بل چا ته مخکې هم دا شوي دي؟",
        },
      },
    ],
  },
  {
    specialty: "Gynecologist",
    questions: [
      {
        key: "gyn_last_period",
        text: {
          en: "When did your last period start?",
          ur: "آپ کی آخری ماہواری کب شروع ہوئی تھی؟",
          roman_ur: "Aap ki aakhri mahwari kab shuru hui thi?",
          ps: "ستاسو وروستۍ میاشتنۍ دوره کله پیل شوې وه؟",
        },
      },
      {
        key: "gyn_period_pattern",
        text: {
          en: "Are your periods regular, and how many days do they last?",
          ur: "کیا ماہواری باقاعدہ آتی ہے، اور کتنے دن رہتی ہے؟",
          roman_ur: "Kya mahwari baqaida aati hai, aur kitne din rehti hai?",
          ps: "ایا میاشتنۍ دوره مو منظمه ده، او څو ورځې دوام کوي؟",
        },
      },
      {
        key: "gyn_pregnant",
        text: {
          en: "Are you pregnant, or could you be?",
          ur: "کیا آپ حاملہ ہیں، یا ہو سکتی ہیں؟",
          roman_ur: "Kya aap hamila hain, ya ho sakti hain?",
          ps: "ایا تاسو امیندواره یاست، یا کېدای شي چې اوسئ؟",
        },
      },
      {
        key: "gyn_unusual_bleeding",
        text: {
          en: "Do you have any bleeding or discharge that is unusual for you?",
          ur: "کیا آپ کو خون یا پانی کا ایسا اخراج ہو رہا ہے جو عام طور پر نہیں ہوتا؟",
          roman_ur:
            "Kya aap ko khoon ya pani ka aisa ikhraj ho raha hai jo aam tor par nahi hota?",
          ps: "ایا داسې وینه یا اوبه درځي چې ستاسو لپاره غیر معمولي وي؟",
        },
      },
      {
        key: "gyn_past_pregnancies",
        text: {
          en: "How many times have you been pregnant, and were there any problems?",
          ur: "آپ کتنی بار حاملہ ہوئی ہیں، اور کیا کوئی مسئلہ ہوا تھا؟",
          roman_ur: "Aap kitni baar hamila hui hain, aur kya koi masla hua tha?",
          ps: "تاسو څو ځله امیندواره شوې یاست، او ایا کومه ستونزه وه؟",
        },
      },
    ],
  },
  {
    specialty: "Pediatrician",
    questions: [
      {
        key: "ped_age_weight",
        text: {
          en: "How old is the child, and what is their weight?",
          ur: "بچے کی عمر اور وزن کتنا ہے؟",
          roman_ur: "Bachay ki umar aur wazan kitna hai?",
          ps: "د ماشوم عمر او وزن څومره دی؟",
        },
      },
      {
        key: "ped_eating_drinking",
        text: {
          en: "Is the child eating and drinking as usual?",
          ur: "کیا بچہ معمول کے مطابق کھا پی رہا ہے؟",
          roman_ur: "Kya bacha mamool ke mutabiq kha pi raha hai?",
          ps: "ایا ماشوم د عادت په څېر خوراک او څښاک کوي؟",
        },
      },
      {
        key: "ped_urine",
        text: {
          en: "Is the child passing urine as usual?",
          ur: "کیا بچہ معمول کے مطابق پیشاب کر رہا ہے؟",
          roman_ur: "Kya bacha mamool ke mutabiq peshab kar raha hai?",
          ps: "ایا ماشوم د عادت په څېر تشې متیازې کوي؟",
        },
      },
      {
        key: "ped_vaccinations",
        text: {
          en: "Are the child's vaccinations up to date?",
          ur: "کیا بچے کے حفاظتی ٹیکے پورے لگے ہوئے ہیں؟",
          roman_ur: "Kya bachay ke hifazati teekay poore lage hue hain?",
          ps: "ایا د ماشوم واکسینونه پوره شوي دي؟",
        },
      },
      {
        key: "ped_sleepy_crying",
        text: {
          en: "Is the child more sleepy, or crying more, than usual?",
          ur: "کیا بچہ معمول سے زیادہ سو رہا ہے یا رو رہا ہے؟",
          roman_ur: "Kya bacha mamool se zyada so raha hai ya ro raha hai?",
          ps: "ایا ماشوم له معمول څخه ډېر ویده کیږي یا ژاړي؟",
        },
      },
    ],
  },
  {
    specialty: "Cardiologist",
    questions: [
      {
        key: "card_effort_or_rest",
        text: {
          en: "Does it come when you are active or when you are resting?",
          ur: "یہ تکلیف چلنے پھرنے یا کام کرنے پر ہوتی ہے یا آرام کے وقت؟",
          roman_ur:
            "Ye takleef chalne phirne ya kaam karne par hoti hai ya aaram ke waqt?",
          ps: "دا ستونزه د کار او حرکت پر مهال وي که د آرام پر مهال؟",
        },
      },
      {
        key: "card_breathless",
        text: {
          en: "Do you get out of breath when you walk or lie flat?",
          ur: "کیا چلنے یا سیدھا لیٹنے پر سانس پھولتا ہے؟",
          roman_ur: "Kya chalne ya seedha letne par saans phoolta hai?",
          ps: "ایا د تګ یا ستوني ستخ پرېوتو پر مهال مو ساه لنډیږي؟",
        },
      },
      {
        key: "card_heartbeat",
        text: {
          en: "Is your heartbeat fast or uneven?",
          ur: "کیا دل کی دھڑکن تیز یا بے ترتیب ہوتی ہے؟",
          roman_ur: "Kya dil ki dharkan tez ya betarteeb hoti hai?",
          ps: "ایا د زړه درزا مو تېزه یا بې نظمه وي؟",
        },
      },
      {
        key: "card_leg_swelling",
        text: {
          en: "Are your feet or legs swollen?",
          ur: "کیا پاؤں یا ٹانگوں میں سوجن ہے؟",
          roman_ur: "Kya paon ya tangon mein sujan hai?",
          ps: "ایا پښې یا لینګي مو پړسېدلي دي؟",
        },
      },
      {
        key: "card_family",
        text: {
          en: "Does anyone in your close family have heart problems?",
          ur: "کیا قریبی خاندان میں کسی کو دل کی تکلیف ہے؟",
          roman_ur: "Kya qareebi khandan mein kisi ko dil ki takleef hai?",
          ps: "ایا ستاسو په نږدې کورنۍ کې څوک د زړه ستونزه لري؟",
        },
      },
    ],
  },
  {
    specialty: "Dentist",
    questions: [
      {
        key: "dent_where",
        text: {
          en: "Which tooth or side of the mouth is it?",
          ur: "کون سا دانت ہے، یا منہ کی کس طرف ہے؟",
          roman_ur: "Kaun sa daant hai, ya munh ki kis taraf hai?",
          ps: "کوم غاښ دی، یا د خولې کوم اړخ دی؟",
        },
      },
      {
        key: "dent_hot_cold_biting",
        text: {
          en: "Does it hurt with hot, cold or sweet things, or when you bite?",
          ur: "کیا گرم، ٹھنڈی یا میٹھی چیز سے یا چبانے پر درد ہوتا ہے؟",
          roman_ur: "Kya garam, thandi ya meethi cheez se ya chabane par dard hota hai?",
          ps: "ایا له ګرم، سړو یا خوږو شیانو سره یا د ژوولو پر مهال درد کوي؟",
        },
      },
      {
        key: "dent_swelling",
        text: {
          en: "Is there any swelling in the gum or face?",
          ur: "کیا مسوڑھے یا چہرے پر سوجن ہے؟",
          roman_ur: "Kya masoorhe ya chehre par sujan hai?",
          ps: "ایا په اورۍ یا مخ کې پړسوب شته؟",
        },
      },
      {
        key: "dent_gums_bleed",
        text: {
          en: "Do your gums bleed?",
          ur: "کیا مسوڑھوں سے خون آتا ہے؟",
          roman_ur: "Kya masoorhon se khoon aata hai?",
          ps: "ایا له اوریو مو وینه راځي؟",
        },
      },
      {
        key: "dent_last_visit",
        text: {
          en: "When did you last see a dentist, and what was done?",
          ur: "آپ آخری بار دانتوں کے ڈاکٹر کے پاس کب گئے، اور کیا کام ہوا تھا؟",
          roman_ur:
            "Aap aakhri baar daanton ke doctor ke paas kab gaye, aur kya kaam hua tha?",
          ps: "وروستی ځل د غاښونو ډاکټر ته کله تللي یاست، او څه یې وکړل؟",
        },
      },
    ],
  },
  {
    specialty: "Neurologist",
    questions: [
      {
        key: "neuro_how_often",
        text: {
          en: "How often does it happen, and how long does it last each time?",
          ur: "یہ کتنی بار ہوتا ہے، اور ہر بار کتنی دیر رہتا ہے؟",
          roman_ur: "Ye kitni baar hota hai, aur har baar kitni der rehta hai?",
          ps: "دا څو ځله کیږي، او هر ځل څومره دوام کوي؟",
        },
      },
      {
        key: "neuro_weak_or_numb",
        text: {
          en: "Is any part of your body weak or numb? Which part?",
          ur: "کیا جسم کا کوئی حصہ کمزور یا سن ہے؟ کون سا حصہ؟",
          roman_ur: "Kya jism ka koi hissa kamzor ya sun hai? Kaun sa hissa?",
          ps: "ایا د بدن کومه برخه مو کمزورې یا بې حسه ده؟ کومه برخه؟",
        },
      },
      {
        key: "neuro_sight_speech_balance",
        text: {
          en: "Has your sight, speech or balance changed?",
          ur: "کیا نظر، بولنے یا توازن میں کوئی تبدیلی آئی ہے؟",
          roman_ur: "Kya nazar, bolne ya tawazun mein koi tabdeeli aayi hai?",
          ps: "ایا ستاسو په لید، خبرو یا توازن کې بدلون راغلی دی؟",
        },
      },
      {
        key: "neuro_fainted",
        text: {
          en: "Have you ever fainted?",
          ur: "کیا آپ کبھی بے ہوش ہوئے ہیں؟",
          roman_ur: "Kya aap kabhi behosh hue hain?",
          ps: "ایا کله بې هوښه شوي یاست؟",
        },
      },
      {
        key: "neuro_set_off_by",
        text: {
          en: "Does anything set it off?",
          ur: "کیا کسی خاص چیز سے یہ شروع ہوتا ہے؟",
          roman_ur: "Kya kisi khaas cheez se ye shuru hota hai?",
          ps: "ایا کوم ځانګړی شی یې پیلوي؟",
        },
      },
    ],
  },
  {
    specialty: "Gastroenterologist",
    questions: [
      {
        key: "gastro_where_eating",
        text: {
          en: "Where in the belly is it, and is it linked to eating?",
          ur: "پیٹ میں تکلیف کہاں ہے، اور کیا اس کا کھانے سے تعلق ہے؟",
          roman_ur: "Pet mein takleef kahan hai, aur kya is ka khane se taalluq hai?",
          ps: "په ګېډه کې ستونزه چېرته ده، او ایا له خوراک سره تړاو لري؟",
        },
      },
      {
        key: "gastro_nausea_vomiting",
        text: {
          en: "Do you have nausea or vomiting?",
          ur: "کیا متلی یا الٹی ہوتی ہے؟",
          roman_ur: "Kya matli ya ulti hoti hai?",
          ps: "ایا زړه بدوالی یا کانګې لرئ؟",
        },
      },
      {
        key: "gastro_stool_change",
        text: {
          en: "Have your stools changed?",
          ur: "کیا پاخانے میں کوئی تبدیلی آئی ہے؟",
          roman_ur: "Kya pakhane mein koi tabdeeli aayi hai?",
          ps: "ایا په ډکو متیازو کې مو بدلون راغلی دی؟",
        },
      },
      {
        key: "gastro_blood",
        text: {
          en: "Have you seen blood in your stools or vomit?",
          ur: "کیا پاخانے یا الٹی میں خون نظر آیا ہے؟",
          roman_ur: "Kya pakhane ya ulti mein khoon nazar aaya hai?",
          ps: "ایا په ډکو متیازو یا کانګو کې مو وینه لیدلې ده؟",
        },
      },
      {
        key: "gastro_weight_hunger",
        text: {
          en: "Have you lost weight, or do you feel less hungry?",
          ur: "کیا وزن کم ہوا ہے یا بھوک کم لگتی ہے؟",
          roman_ur: "Kya wazan kam hua hai ya bhook kam lagti hai?",
          ps: "ایا وزن مو کم شوی یا لوږه مو کمه شوې ده؟",
        },
      },
    ],
  },
] as const satisfies readonly QuestionSet[];

/** The fields that have a question list. */
export type SpecialtyName = (typeof SETS)[number]["specialty"];

export type SpecialtySlotKey = (typeof SETS)[number]["questions"][number]["key"];

export const SPECIALTY_QUESTIONS: readonly QuestionSet<
  SpecialtyName,
  SpecialtySlotKey
>[] = SETS;
