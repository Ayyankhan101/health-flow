/**
 * Screen copy for patients, in the four product languages. Doctor and admin
 * screens are English only (their reports are written in English). The Urdu,
 * Roman Urdu and Pashto strings are unreviewed drafts.
 */
import type { Locale } from "@/packages/clinical-protocol";

type Copy = Record<Locale, string>;

const c = (en: string, ur: string, roman_ur: string, ps: string): Copy => ({
  en,
  ur,
  roman_ur,
  ps,
});

export const APP_COPY = {
  // Navigation and account
  navHome: c("Home", "ہوم", "Home", "کور"),
  pageNotFound: c(
    "This page could not be found.",
    "یہ صفحہ نہیں ملا۔",
    "Ye safha nahi mila.",
    "دا پاڼه ونه موندل شوه.",
  ),
  tryAgain: c("Try again", "دوبارہ کوشش کریں", "Dobara koshish karein", "بیا هڅه وکړئ"),
  navDoctors: c("Find doctors", "ڈاکٹر تلاش کریں", "Doctor dhoondein", "ډاکټر ومومئ"),
  navAppointments: c("Appointments", "اپائنٹمنٹس", "Appointments", "لیدنې"),
  navRecords: c("Health records", "طبی ریکارڈ", "Tibbi record", "روغتیايي ریکارډ"),
  navProfile: c("My profile", "میرا پروفائل", "Mera profile", "زما پروفایل"),
  menu: c("Menu", "مینو", "Menu", "مینو"),
  language: c("Language", "زبان", "Zaban", "ژبه"),
  notifications: c("Notifications", "اطلاعات", "Notifications", "خبرتیاوې"),
  noNotifications: c(
    "Nothing new yet.",
    "ابھی کوئی نئی اطلاع نہیں۔",
    "Abhi koi nayi itlaa nahi.",
    "تر اوسه نوی خبر نشته.",
  ),
  account: c("Account", "اکاؤنٹ", "Account", "حساب"),
  darkMode: c("Dark mode", "ڈارک موڈ", "Dark mode", "تیاره بڼه"),
  lightMode: c("Light mode", "لائٹ موڈ", "Light mode", "روښانه بڼه"),
  signIn: c("Sign in", "سائن ان", "Sign in", "ننوتل"),
  signOut: c("Sign out", "لاگ آؤٹ", "Sign out", "وتل"),
  register: c("Create account", "اکاؤنٹ بنائیں", "Account banayein", "حساب جوړ کړئ"),
  joinDoctor: c(
    "Join as doctor",
    "بطور ڈاکٹر شامل ہوں",
    "Bator doctor shamil hon",
    "د ډاکټر په توګه شامل شئ",
  ),
  close: c("Close", "بند کریں", "Band karein", "تړل"),
  notEmergencyService: c(
    "Shifa Flow is not an emergency service.",
    "Shifa Flow ہنگامی سروس نہیں ہے۔",
    "Shifa Flow emergency service nahi hai.",
    "Shifa Flow بیړنی خدمت نه دی.",
  ),
  // Shown on every page while DATA_MODE=demo.
  demoBanner: c(
    "Demo mode: every patient, doctor and record on this site is fictional. Do not enter real health information. Bookings here are not real consultations.",
    "ڈیمو موڈ: اس سائٹ پر موجود تمام مریض، ڈاکٹر اور ریکارڈ فرضی ہیں۔ اپنی اصل صحت کی معلومات درج نہ کریں۔ یہاں کی بکنگز حقیقی مشورے نہیں ہیں۔",
    "Demo mode: is site par tamam mareez, doctor aur record farzi hain. Apni asal sehat ki maloomat darj na karein. Yahan ki bookings asal mashware nahi hain.",
    "ډیمو حالت: پدې سایټ کې ټول ناروغان، ډاکټران او ریکارډونه فرضي دي. خپل رښتینې روغتیایي معلومات مه ورکوئ. دلته بکنګونه رښتینې مشورې نه دي.",
  ),

  // Home
  heroTitle: c(
    "Find the right doctor,",
    "صحیح ڈاکٹر تلاش کریں،",
    "Sahi doctor dhoondein,",
    "مناسب ډاکټر ومومئ،",
  ),
  heroAccent: c("right now.", "ابھی۔", "abhi.", "همدا اوس."),
  heroLead: c(
    "Book a video consultation with a verified doctor in Pakistan.",
    "پاکستان میں تصدیق شدہ ڈاکٹر سے ویڈیو مشاورت بک کریں۔",
    "Pakistan mein tasdeeq shuda doctor se video mashwara book karein.",
    "په پاکستان کې له تایید شوي ډاکټر سره د ویډیويي مشورې وخت ونیسئ.",
  ),
  verifiedDoctors: c(
    "Verified doctors",
    "تصدیق شدہ ڈاکٹر",
    "Tasdeeq shuda doctor",
    "تایید شوي ډاکټران",
  ),
  searchPlaceholder: c(
    "Doctor or specialty",
    "ڈاکٹر یا شعبہ",
    "Doctor ya shoba",
    "ډاکټر یا څانګه",
  ),
  search: c("Search", "تلاش", "Talash", "لټون"),
  allCities: c("All cities", "تمام شہر", "Tamam shehar", "ټول ښارونه"),
  popular: c("Popular", "مقبول", "Maqbool", "مشهور"),
  serviceVideo: c(
    "Video consultation",
    "ویڈیو مشاورت",
    "Video mashwara",
    "ویډیويي مشوره",
  ),
  serviceVideoLead: c(
    "Meet a doctor online",
    "گھر سے ڈاکٹر سے ملیں",
    "Ghar se doctor se milein",
    "له ډاکټر سره آنلاین وګورئ",
  ),
  serviceVideoAction: c("Book now", "ابھی بک کریں", "Abhi book karein", "وخت ونیسئ"),
  serviceIntake: c(
    "Tell us your problem",
    "اپنا مسئلہ بتائیں",
    "Apna masla batayein",
    "خپله ستونزه ووایاست",
  ),
  serviceIntakeLead: c(
    "So your doctor is ready before you talk",
    "تاکہ ڈاکٹر بات سے پہلے تیار ہو",
    "Taake doctor baat se pehle tayyar ho",
    "ترڅو ډاکټر له خبرو مخکې چمتو وي",
  ),
  serviceIntakeAction: c(
    "Start now",
    "ابھی شروع کریں",
    "Abhi shuru karein",
    "اوس پیل کړئ",
  ),
  serviceRecordsLead: c(
    "Reports and prescriptions",
    "رپورٹس اور نسخے",
    "Reports aur nuskhe",
    "راپورونه او نسخې",
  ),
  serviceRecordsAction: c(
    "View records",
    "ریکارڈ دیکھیں",
    "Record dekhein",
    "ریکارډ وګورئ",
  ),
  browseSpecialty: c(
    "Find a doctor by type",
    "ڈاکٹر کی قسم سے تلاش کریں",
    "Doctor ki qism se dhoondein",
    "د ډاکټر د ډول له مخې لټون",
  ),
  doctorsOnline: c(
    "Doctors available online",
    "آن لائن دستیاب ڈاکٹر",
    "Online dastyab doctor",
    "آنلاین ډاکټران",
  ),
  viewAll: c("View all", "سب دیکھیں", "Sab dekhein", "ټول وګورئ"),

  // Doctors
  directoryLead: c(
    "Choose a verified doctor for a video consultation. All times are Pakistan time.",
    "ویڈیو مشاورت کے لیے تصدیق شدہ ڈاکٹر منتخب کریں۔ تمام اوقات پاکستانی وقت کے مطابق ہیں۔",
    "Video mashware ke liye tasdeeq shuda doctor chunein. Tamam auqaat Pakistan time ke mutabiq hain.",
    "د ویډیويي مشورې لپاره تایید شوی ډاکټر وټاکئ. ټول وختونه د پاکستان پر وخت دي.",
  ),
  allGenders: c("All genders", "مرد اور خواتین", "Mard aur khawateen", "ټول"),
  femaleDoctors: c(
    "Female doctors",
    "خواتین ڈاکٹر",
    "Khawateen doctor",
    "ښځینه ډاکټرانې",
  ),
  maleDoctors: c("Male doctors", "مرد ڈاکٹر", "Mard doctor", "نارینه ډاکټران"),
  allSpecialties: c(
    "All types of doctor",
    "ڈاکٹروں کی تمام اقسام",
    "Doctoron ki tamam aqsaam",
    "د ډاکټرانو ټول ډولونه",
  ),
  noDoctors: c(
    "No doctors match this search",
    "اس تلاش میں کوئی ڈاکٹر نہیں ملا",
    "Is talash mein koi doctor nahi mila",
    "دې لټون ته ډاکټر ونه موندل شو",
  ),
  showAllDoctors: c(
    "Show all doctors",
    "تمام ڈاکٹر دکھائیں",
    "Tamam doctor dikhayein",
    "ټول ډاکټران وښایئ",
  ),
  yearsExperience: c("years experience", "سال کا تجربہ", "saal ka tajurba", "کاله تجربه"),
  viewProfile: c("Profile", "پروفائل", "Profile", "پروفایل"),
  doctorProfile: c(
    "Doctor profile",
    "ڈاکٹر کا پروفائل",
    "Doctor ka profile",
    "د ډاکټر پروفایل",
  ),
  verified: c("Verified", "تصدیق شدہ", "Tasdeeq shuda", "تایید شوی"),
  qualifications: c(
    "Degrees and training",
    "ڈگریاں اور تربیت",
    "Degrian aur tarbiyat",
    "ډګرۍ او روزنه",
  ),
  experience: c("Experience", "تجربہ", "Tajurba", "تجربه"),
  languagesSpoken: c("Languages", "زبانیں", "Zabanein", "ژبې"),
  registrationNumber: c(
    "Licence number",
    "لائسنس نمبر",
    "Licence number",
    "د جواز شمېره",
  ),
  bookVisit: c("Book a visit", "وقت لیں", "Waqt lein", "وخت ونیسئ"),
  noOpenTimes: c(
    "No open times",
    "کوئی خالی وقت نہیں",
    "Koi khali waqt nahi",
    "خالي وخت نشته",
  ),
  today: c("Today", "آج", "Aaj", "نن"),
  tomorrow: c("Tomorrow", "کل", "Kal", "سبا"),
  chooseTime: c("Choose a time", "وقت منتخب کریں", "Waqt chunein", "وخت وټاکئ"),
  pakistanTime: c("Pakistan time", "پاکستانی وقت", "Pakistan time", "د پاکستان وخت"),
  callOpensAt: c(
    "The call opens at {time}, Pakistan time.",
    "کال {time} پر کھلے گی، پاکستانی وقت۔",
    "Call {time} par khulegi, Pakistan ka waqt.",
    "کال به په {time} خلاص شي، د پاکستان وخت.",
  ),
  earlier: c("Earlier", "پہلے", "Pehle", "مخکې"),
  later: c("Later", "بعد میں", "Baad mein", "وروسته"),
  confirmBooking: c(
    "Confirm booking",
    "بکنگ کی تصدیق کریں",
    "Booking confirm karein",
    "بکینګ تایید کړئ",
  ),
  confirmNewTime: c(
    "Confirm new time",
    "نئے وقت کی تصدیق کریں",
    "Naya waqt confirm karein",
    "نوی وخت تایید کړئ",
  ),
  booked: c(
    "Your appointment is booked.",
    "آپ کا وقت بک ہو گیا ہے۔",
    "Aap ka waqt book ho gaya hai.",
    "ستاسو وخت ونیول شو.",
  ),
  onlyPatientsBook: c(
    "Only patients can book a visit.",
    "صرف مریض اپائنٹمنٹ بک کر سکتے ہیں۔",
    "Sirf mareez appointment book kar sakte hain.",
    "یوازې ناروغان لیدنه نیولای شي.",
  ),
  signInToBook: c(
    "Sign in to book",
    "بک کرنے کے لیے سائن ان کریں",
    "Book karne ke liye sign in karein",
    "د وخت نیولو لپاره ننوځئ",
  ),

  // Intake
  intakeTitle: c(
    "Tell us your problem",
    "اپنا مسئلہ بتائیں",
    "Apna masla batayein",
    "خپله ستونزه ووایاست",
  ),
  intakeLead: c(
    "Tell us what is wrong in your own words. You can read and change everything before it goes to your doctor. This does not tell you what illness you have or what medicine to take.",
    "اپنے الفاظ میں بتائیں کہ کیا مسئلہ ہے۔ ڈاکٹر کو جانے سے پہلے آپ سب کچھ پڑھ اور بدل سکتے ہیں۔ یہ نہیں بتاتا کہ آپ کو کیا بیماری ہے یا کون سی دوا لینی ہے۔",
    "Apne alfaz mein batayein ke kya masla hai. Doctor ko jaane se pehle aap sab kuch parh aur badal sakte hain. Ye nahi batata ke aap ko kya bimari hai ya kaun si dawa leni hai.",
    "په خپلو ټکو ووایاست چې څه ستونزه ده. ډاکټر ته له تللو مخکې هر څه لوستلی او بدلولی شئ. دا نه وايي چې تاسو کومه ناروغي لرئ یا کوم درمل واخلئ.",
  ),
  // The three windows, one after the other
  stepWords: c("Your problem", "آپ کا مسئلہ", "Aap ka masla", "ستاسو ستونزه"),
  stepQuestions: c("Questions", "سوالات", "Sawalat", "پوښتنې"),
  stepCheck: c(
    "Check and approve",
    "دیکھیں اور منظور کریں",
    "Dekhein aur manzoor karein",
    "وګورئ او تایید یې کړئ",
  ),
  ownWords: c("In your own words", "اپنے الفاظ میں", "Apne alfaz mein", "په خپلو ټکو کې"),
  questionsTitle: c(
    "A few short questions",
    "چند مختصر سوالات",
    "Chand mukhtasar sawalat",
    "څو لنډې پوښتنې",
  ),
  questionsLead: c(
    "Answer by voice or typing. You can read and change every answer in the next step.",
    "بول کر یا لکھ کر جواب دیں۔ اگلے مرحلے میں آپ ہر جواب پڑھ اور بدل سکتے ہیں۔",
    "Bol kar ya likh kar jawab dein. Agle marhale mein aap har jawab parh aur badal sakte hain.",
    "په غږ یا لیکلو ځواب ورکړئ. په بل ګام کې هر ځواب لوستلی او بدلولی شئ.",
  ),
  questionCount: c(
    "Question {n} of {total}",
    "{total} میں سے سوال {n}",
    "{total} mein se sawal {n}",
    "له {total} څخه پوښتنه {n}",
  ),
  askedAgain: c(
    "Your last answer was about something else. We kept it. Please answer this question once more.",
    "آپ کا پچھلا جواب کسی اور بات کے بارے میں تھا۔ ہم نے اسے رکھ لیا ہے۔ براہِ کرم اس سوال کا جواب ایک بار پھر دیں۔",
    "Aap ka pichla jawab kisi aur baat ke baare mein tha. Hum ne use rakh liya hai. Baraye meharbani is sawal ka jawab aik baar phir dein.",
    "ستاسو تېر ځواب د بل څه په اړه و. موږ هغه وساته. مهرباني وکړئ دې پوښتنې ته یو ځل بیا ځواب ورکړئ.",
  ),
  doctorType: c(
    "Which type of doctor do you need?",
    "آپ کو کس قسم کے ڈاکٹر کی ضرورت ہے؟",
    "Aap ko kis qism ke doctor ki zaroorat hai?",
    "تاسو کوم ډول ډاکټر ته اړتیا لرئ؟",
  ),
  questionsFor: c(
    "Questions for:",
    "سوالات برائے:",
    "Sawalat baraye:",
    "پوښتنې د دې لپاره:",
  ),
  describePlaceholder: c(
    "Example: I have had a headache for two days. I take no medicines.",
    "مثال: مجھے دو دن سے سر درد ہے۔ میں کوئی دوا نہیں لیتا۔",
    "Misaal: mujhe do din se sar dard hai. Main koi dawa nahi leta.",
    "بېلګه: له دوو ورځو راهیسې مې سر درد کوي. هېڅ درمل نه کاروم.",
  ),
  listen: c("Listen", "سنیں", "Sunein", "واورئ"),
  readQuestionsAloud: c(
    "Read questions aloud",
    "سوالات بول کر سنائیں",
    "Sawalat bol kar sunayein",
    "پوښتنې په غږ راته ولولئ",
  ),
  dictate: c("Voice", "آواز", "Awaaz", "غږ"),
  stopRecording: c(
    "Listening… tap to stop",
    "سن رہے ہیں… روکنے کے لیے دبائیں",
    "Sun rahe hain… rokne ke liye dabayein",
    "اورېدل کېږي… د درولو لپاره کېکاږئ",
  ),
  speakNow: c(
    "The microphone is on. Speak now.",
    "مائیک آن ہے۔ اب بولیں۔",
    "Mic on hai. Ab bolein.",
    "مایک چالان دی. اوس خبرې وکړئ.",
  ),
  transcribing: c(
    "Turning your voice into text…",
    "آپ کی آواز تحریر میں بدلی جا رہی ہے…",
    "Aap ki awaz likhai mein badli ja rahi hai…",
    "ستاسو غږ په لیکنه اړول کېږي…",
  ),
  checkTranscript: c(
    "Check the text and correct anything that is wrong.",
    "تحریر پڑھیں اور غلطی درست کریں۔",
    "Likhai parhein aur ghalti durust karein.",
    "لیکنه وګورئ او غلطۍ سمې کړئ.",
  ),
  micUnavailable: c(
    "The microphone is not available. Please type instead.",
    "مائیکروفون دستیاب نہیں۔ براہِ کرم لکھ کر بتائیں۔",
    "Microphone dastyab nahi. Baraye meharbani likh kar batayein.",
    "مایکروفون نشته. مهرباني وکړئ ولیکئ.",
  ),
  consentLabel: c(
    "I agree that Shifa Flow may use AI to organise what I write or say into a report and to translate it. For this, my words and voice recordings go to outside companies: Microsoft Azure and Groq. Shifa Flow may share the report with the doctor I book, and show my earlier reports, visits, prescriptions and doctors' notes to any doctor I book later. I can withdraw this in my profile.",
    "میں متفق ہوں کہ Shifa Flow میری لکھی یا کہی ہوئی بات کو اے آئی کی مدد سے رپورٹ میں ترتیب دے اور اس کا ترجمہ کرے۔ اس کے لیے میری باتیں اور آواز کی ریکارڈنگ باہر کی کمپنیوں Microsoft Azure اور Groq کو بھیجی جاتی ہیں۔ Shifa Flow وہ رپورٹ میرے منتخب کردہ ڈاکٹر کو دکھا سکتا ہے، اور میری پچھلی رپورٹس، ملاقاتیں، نسخے اور ڈاکٹروں کے نوٹس بعد میں میرے منتخب کردہ ڈاکٹر کو بھی دکھا سکتا ہے۔ میں اپنے پروفائل سے یہ رضامندی واپس لے سکتا ہوں۔",
    "Main razi hoon ke Shifa Flow meri likhi ya kahi baat ko AI ki madad se report mein tarteeb de aur us ka tarjuma kare. Is ke liye meri baatein aur awaaz ki recordings bahar ki companies Microsoft Azure aur Groq ko bheji jati hain. Shifa Flow wo report mere chune hue doctor ko dikha sakta hai, aur meri pichli reports, mulaqatein, nuskhe aur doctors ke notes baad mein mere chune hue doctor ko bhi dikha sakta hai. Main apne profile se ye razamandi wapas le sakta hoon.",
    "زه منم چې Shifa Flow زما لیکلې یا ویلې خبرې د AI په مرسته په راپور کې ترتیب کړي او ویې ژباړي. د دې لپاره زما خبرې او د غږ ثبتونه بهرنیو شرکتونو Microsoft Azure او Groq ته لېږل کېږي. Shifa Flow کولی شي هغه راپور زما ټاکلي ډاکټر ته وښيي، او زما پخواني راپورونه، لیدنې، نسخې او د ډاکټرانو یادښتونه وروسته ټاکل شوي ډاکټر ته هم وښيي. زه دا رضایت له خپل پروفایل څخه بېرته اخیستلی شم.",
  ),
  continue: c("Continue", "آگے بڑھیں", "Aage barhein", "دوام ورکړئ"),
  working: c(
    "Please wait…",
    "براہِ کرم انتظار کریں…",
    "Baraye meharbani intezar karein…",
    "مهرباني وکړئ انتظار وکړئ…",
  ),
  followUpHint: c(
    "A short question about something you did not mention.",
    "اس بات پر ایک مختصر سوال جو آپ نے نہیں بتائی۔",
    "Us baat par aik mukhtasar sawal jo aap ne nahi batayi.",
    "د هغه څه په اړه لنډه پوښتنه چې تاسو ونه ویل.",
  ),
  answer: c("Your answer", "آپ کا جواب", "Aap ka jawab", "ستاسو ځواب"),
  skip: c("Skip", "چھوڑ دیں", "Chhor dein", "پرېږدئ"),
  send: c("Send", "بھیجیں", "Bhejein", "ولیږئ"),
  reviewDetails: c(
    "Check your summary",
    "اپنا خلاصہ دیکھیں",
    "Apna khulasa dekhein",
    "خپل لنډیز وګورئ",
  ),
  // Names the Change button, so keep the two the same.
  checkLead: c(
    "Read each line. “Change” asks that question again and deletes the old answer. No doctor sees these answers until you approve them.",
    "ہر لائن پڑھیں۔ ”بدلیں“ دبانے سے وہ سوال دوبارہ پوچھا جاتا ہے اور پرانا جواب مٹ جاتا ہے۔ آپ کی منظوری سے پہلے کوئی ڈاکٹر یہ جوابات نہیں دیکھتا۔",
    "Har line parhein. “Badlein” dabane se wo sawal dobara poocha jata hai aur purana jawab mit jata hai. Aap ki manzoori se pehle koi doctor ye jawabat nahi dekhta.",
    "هره کرښه ولولئ. د «بدل یې کړئ» په کېکاږلو هغه پوښتنه بیا کېږي او زوړ ځواب ړنګېږي. ستاسو له تایید مخکې هېڅ ډاکټر دا ځوابونه نه ویني.",
  ),
  otherFieldAnswered: c(
    "You answered the questions for: {answered}. This appointment is with: {booked}. To get the questions for this doctor, press “{button}”.",
    "آپ نے ان کے سوالات کے جواب دیے ہیں: {answered}۔ یہ اپائنٹمنٹ ان کے ساتھ ہے: {booked}۔ اس ڈاکٹر کے سوالات کے لیے ”{button}“ دبائیں۔",
    "Aap ne in ke sawalat ke jawab diye hain: {answered}. Ye appointment in ke saath hai: {booked}. Is doctor ke sawalat ke liye “{button}” dabayein.",
    "تاسو د دې ډاکټر پوښتنو ته ځواب ورکړی: {answered}. دا لیدنه له دې ډاکټر سره ده: {booked}. د دې ډاکټر د پوښتنو لپاره «{button}» کېکاږئ.",
  ),
  approveAndSend: c(
    "Approve and send to {doctor}",
    "منظور کریں اور {doctor} کو بھیجیں",
    "Manzoor karein aur {doctor} ko bhejein",
    "تایید یې کړئ او {doctor} ته یې ولیږئ",
  ),
  approveAndSave: c(
    "Approve and save",
    "منظور کر کے محفوظ کریں",
    "Manzoor kar ke mehfooz karein",
    "تایید یې کړئ او خوندي یې کړئ",
  ),
  answersFor: c(
    "These answers are for your appointment:",
    "یہ جوابات آپ کی اس اپائنٹمنٹ کے لیے ہیں:",
    "Ye jawabat aap ki is appointment ke liye hain:",
    "دا ځوابونه ستاسو د دې لیدنې لپاره دي:",
  ),
  somethingElse: c(
    "This is about something else",
    "یہ کسی اور مسئلے کے بارے میں ہے",
    "Ye kisi aur masle ke baare mein hai",
    "دا د بلې ستونزې په اړه ده",
  ),
  answersSentTo: c(
    "Your answers were sent to {doctor}.",
    "آپ کے جوابات {doctor} کو بھیج دیے گئے ہیں۔",
    "Aap ke jawabat {doctor} ko bhej diye gaye hain.",
    "ستاسو ځوابونه {doctor} ته ولیږل شول.",
  ),
  listeningIn: c(
    "Listening in: {language}",
    "سننے کی زبان: {language}",
    "Sunne ki zubaan: {language}",
    "د اورېدو ژبه: {language}",
  ),
  recordAgain: c(
    "Record again",
    "دوبارہ ریکارڈ کریں",
    "Dobara record karein",
    "بیا یې ثبت کړئ",
  ),
  clearText: c("Clear", "صاف کریں", "Saaf karein", "پاک یې کړئ"),
  cancelRecording: c("Cancel", "منسوخ کریں", "Cancel karein", "لغوه یې کړئ"),
  change: c("Change", "بدلیں", "Badlein", "بدل یې کړئ"),
  answerNow: c("Answer now", "ابھی جواب دیں", "Abhi jawab dein", "اوس ځواب ورکړئ"),
  editWords: c(
    "Edit my words",
    "میرے الفاظ درست کریں",
    "Mere alfaaz durust karein",
    "زما خبرې سمې کړئ",
  ),
  editWordsWarning: c(
    "When you continue, the questions start again and your earlier answers are deleted.",
    "آگے بڑھنے پر سوالات دوبارہ شروع ہوں گے اور آپ کے پچھلے جوابات مٹ جائیں گے۔",
    "Aage barhne par sawalat dobara shuru honge aur aap ke pichle jawabat mit jayenge.",
    "کله چې دوام ورکړئ، پوښتنې به بیا پیل شي او ستاسو مخکیني ځوابونه به ړنګ شي.",
  ),
  // Names the Remove draft button, so keep the two the same.
  editWordsWarned: c(
    "The warning stays when you continue: your earlier answers are deleted and no questions are asked. If a mistake caused the warning, go back, choose “Remove draft” and start again.",
    "آگے بڑھنے پر بھی انتباہ رہے گا: آپ کے پچھلے جوابات مٹ جائیں گے اور کوئی سوال نہیں پوچھا جائے گا۔ اگر انتباہ غلطی سے آیا ہے تو واپس جائیں، ”یہ جوابات ہٹائیں“ دبائیں اور دوبارہ شروع کریں۔",
    "Aage barhne par bhi warning rahegi: aap ke pichle jawabat mit jayenge aur koi sawal nahi poocha jayega. Agar warning ghalti se aayi hai to wapas jayein, “Ye jawabat hatayein” dabayein aur dobara shuru karein.",
    "که دوام ورکړئ، خبرداری به پاتې وي: ستاسو مخکیني ځوابونه به ړنګ شي او پوښتنې به نه کېږي. که خبرداری د تېروتنې له امله وي، بېرته لاړ شئ، «دا ځوابونه لرې کړئ» کېکاږئ او له سره پیل وکړئ.",
  ),
  backToAnswers: c(
    "Back to my answers",
    "میرے جوابات پر واپس",
    "Mere jawabat par wapas",
    "بېرته زما ځوابونو ته",
  ),
  changeDone: c("Done", "ہو گیا", "Ho gaya", "وشو"),
  undoChange: c("Undo", "تبدیلی واپس لیں", "Tabdeeli wapas lein", "بدلون بېرته کړئ"),
  changedNotSent: c(
    "Changed. Not sent yet.",
    "بدل دیا گیا۔ ابھی بھیجا نہیں گیا۔",
    "Badal diya gaya. Abhi bheja nahi gaya.",
    "بدل شو. لا نه دی لیږل شوی.",
  ),
  sendTo: c(
    "Send to {doctor}",
    "{doctor} کو بھیجیں",
    "{doctor} ko bhejein",
    "{doctor} ته یې ولیږئ",
  ),
  removeDraft: c(
    "Remove draft",
    "یہ جوابات ہٹائیں",
    "Ye jawabat hatayein",
    "دا ځوابونه لرې کړئ",
  ),
  removeDraftAsk: c(
    "Remove this draft? Your words, answers and summary are deleted for good.",
    "یہ جوابات ہٹائیں؟ آپ کے الفاظ، جوابات اور خلاصہ ہمیشہ کے لیے مٹ جائیں گے۔",
    "Ye jawabat hatayein? Aap ke alfaaz, jawabat aur khulasa hamesha ke liye mit jayenge.",
    "دا ځوابونه لرې کړئ؟ ستاسو خبرې، ځوابونه او لنډیز به د تل لپاره ړنګ شي.",
  ),
  skipForNow: c("Skip for now", "ابھی چھوڑ دیں", "Abhi chhor dein", "اوس یې پرېږدئ"),
  skipForNowHint: c(
    "You can add your answers later from Appointments.",
    "آپ بعد میں اپائنٹمنٹس سے اپنے جوابات شامل کر سکتے ہیں۔",
    "Aap baad mein Appointments se apne jawabat shamil kar sakte hain.",
    "تاسو وروسته له لیدنو څخه خپل ځوابونه زیاتولی شئ.",
  ),
  bookedNextStep: c(
    "Next, tell us your problem. It helps the doctor get ready for you.",
    "اب اپنا مسئلہ بتائیں۔ اس سے ڈاکٹر آپ کے لیے تیار ہو جاتا ہے۔",
    "Ab apna masla batayein. Is se doctor aap ke liye tayyar ho jata hai.",
    "اوس خپله ستونزه ووایاست. دا ډاکټر ته مرسته کوي چې ستاسو لپاره چمتو شي.",
  ),
  startedOn: c(
    "You started this on",
    "شروع کرنے کی تاریخ:",
    "Shuru karne ki tareekh:",
    "د پیل نېټه:",
  ),
  savedAnswersTitle: c(
    "You already have saved answers",
    "آپ کے پاس پہلے سے محفوظ جوابات ہیں",
    "Aap ke paas pehle se mehfooz jawabat hain",
    "تاسو سره مخکې خوندي ځوابونه شته",
  ),
  savedOn: c(
    "Saved on",
    "محفوظ کرنے کی تاریخ:",
    "Mehfooz karne ki tareekh:",
    "د خوندي کولو نېټه:",
  ),
  sendSavedAnswers: c(
    "Send my saved answers",
    "میرے محفوظ جوابات بھیجیں",
    "Mere mehfooz jawabat bhejein",
    "زما خوندي ځوابونه ولیږئ",
  ),

  // Report
  reportTitle: c(
    "Your symptom report",
    "آپ کی علامات کی رپورٹ",
    "Aap ki alamaat ki report",
    "ستاسو د نښو راپور",
  ),
  summaryTitle: c("Your summary", "آپ کا خلاصہ", "Aap ka khulasa", "ستاسو لنډیز"),
  reportLead: c(
    "Read each line. Fix anything that is wrong, then send it. Your doctor sees the latest version you sent.",
    "ہر لائن پڑھیں۔ غلطی ہو تو ٹھیک کریں، پھر بھیج دیں۔ ڈاکٹر آپ کی آخری بھیجی ہوئی بات دیکھے گا۔",
    "Har line parhein. Ghalti ho to theek karein, phir bhej dein. Doctor aap ki aakhri bheji hui baat dekhega.",
    "هره کرښه ولولئ. غلطي وي نو سمه یې کړئ، بیا یې ولیږئ. ډاکټر به ستاسو وروستی لیږل شوی وویني.",
  ),
  reportPassword: c(
    "Your summary opens with your password. Type the password you sign in with.",
    "آپ کا خلاصہ آپ کے پاس ورڈ سے کھلتا ہے۔ وہی پاس ورڈ لکھیں جس سے آپ سائن ان کرتے ہیں۔",
    "Aap ka khulasa aap ke password se khulta hai. Wahi password likhein jis se aap sign in karte hain.",
    "ستاسو لنډیز ستاسو په پټنوم پرانیستل کېږي. هغه پټنوم ولیکئ چې پرې ننوځئ.",
  ),
  reportOpen: c(
    "Show my summary",
    "میرا خلاصہ دکھائیں",
    "Mera khulasa dikhayein",
    "زما لنډیز وښایاست",
  ),
  missing: c("Missing", "موجود نہیں", "Maujood nahi", "نشته"),
  notSure: c(
    "Not sure, please check",
    "یقینی نہیں، براہِ کرم دیکھیں",
    "Yaqeeni nahi, baraye meharbani dekhein",
    "ډاډه نه دی، مهرباني وکړئ وګورئ",
  ),
  fromYourWords: c(
    "From your words",
    "آپ کے الفاظ سے",
    "Aap ke alfaz se",
    "ستاسو له ټکو",
  ),
  sendChanges: c(
    "Send changes",
    "تبدیلیاں بھیجیں",
    "Tabdeeliyan bhejein",
    "بدلونونه ولیږئ",
  ),
  changesSent: c(
    "Saved. Your doctor will see this version.",
    "محفوظ ہو گیا۔ ڈاکٹر یہی نئی بات دیکھے گا۔",
    "Mehfooz ho gaya. Doctor yehi nayi baat dekhega.",
    "خوندي شو. ډاکټر به همدا نوې بڼه وویني.",
  ),
  saveChanges: c(
    "Save changes",
    "تبدیلیاں محفوظ کریں",
    "Tabdeeliyan mehfooz karein",
    "بدلونونه خوندي کړئ",
  ),
  submitted: c(
    "Your answers are saved.",
    "آپ کے جوابات محفوظ ہو گئے ہیں۔",
    "Aap ke jawabat mehfooz ho gaye hain.",
    "ستاسو ځوابونه خوندي شول.",
  ),
  findDoctorWithReport: c(
    "Book an appointment",
    "اپائنٹمنٹ بک کریں",
    "Appointment book karein",
    "لیدنه ونیسئ",
  ),

  // Appointments and call
  noAppointments: c(
    "You have no appointments yet",
    "ابھی آپ کی کوئی اپائنٹمنٹ نہیں",
    "Abhi aap ki koi appointment nahi",
    "تر اوسه ستاسو لیدنه نشته",
  ),
  statusConfirmed: c("Confirmed", "تصدیق شدہ", "Confirmed", "تایید شوې"),
  statusCompleted: c("Completed", "مکمل", "Mukammal", "بشپړه"),
  statusCancelled: c("Cancelled", "منسوخ", "Mansookh", "لغوه شوې"),
  statusMissed: c("Missed", "رہ گئی", "Reh gayi", "پاتې شوې"),
  join: c("Join call", "کال میں شامل ہوں", "Call join karein", "کال ته ورشئ"),
  viewOrChange: c(
    "View or change",
    "دیکھیں یا بدلیں",
    "Dekhein ya badlein",
    "وګورئ یا یې بدل کړئ",
  ),
  tellDoctorProblem: c(
    "Tell the doctor your problem",
    "ڈاکٹر کو اپنا مسئلہ بتائیں",
    "Doctor ko apna masla batayein",
    "ډاکټر ته خپله ستونزه ووایاست",
  ),
  reschedule: c("Change time", "وقت بدلیں", "Waqt badlein", "وخت بدل کړئ"),
  cancel: c(
    "Cancel visit",
    "اپائنٹمنٹ منسوخ کریں",
    "Appointment cancel karein",
    "لیدنه لغوه کړئ",
  ),
  cancelAsk: c(
    "Cancel this visit?",
    "یہ اپائنٹمنٹ منسوخ کریں؟",
    "Ye appointment cancel karein?",
    "دا لیدنه لغوه کړئ؟",
  ),
  keep: c("Keep it", "رہنے دیں", "Rehne dein", "پرېږدئ"),
  notReviewed: c(
    "Not yet checked by a doctor",
    "ڈاکٹر نے ابھی نہیں دیکھا",
    "Doctor ne abhi nahi dekha",
    "ډاکټر لا نه دی کتلی",
  ),
  reviewed: c(
    "Checked by a doctor",
    "ڈاکٹر نے دیکھ لیا",
    "Doctor ne dekh liya",
    "ډاکټر کتلی دی",
  ),
  joinCall: c(
    "Join the video call",
    "ویڈیو کال میں شامل ہوں",
    "Video call join karein",
    "ویډیو کال ته ورشئ",
  ),
  audioOnly: c("Audio only", "صرف آواز", "Sirf awaz", "یوازې غږ"),
  waitingFor: c(
    "Waiting for the other person to join…",
    "دوسرے شخص کے شامل ہونے کا انتظار ہے…",
    "Doosre shakhs ke shamil hone ka intezar hai…",
    "د بل کس د ورتګ انتظار دی…",
  ),
  connected: c("Connected", "رابطہ ہو گیا", "Rabta ho gaya", "وصل شو"),
  peerLeft: c(
    "The other person left the call.",
    "دوسرا شخص کال سے چلا گیا۔",
    "Doosra shakhs call se chala gaya.",
    "بل کس له کاله ووت.",
  ),
  muteMic: c(
    "Microphone on or off",
    "مائیکروفون آن یا آف",
    "Microphone on ya off",
    "مایکروفون چالان یا بند",
  ),
  toggleCamera: c(
    "Camera on or off",
    "کیمرہ آن یا آف",
    "Camera on ya off",
    "کمره چالانه یا بنده",
  ),
  connectingAgain: c(
    "Connecting again. Please wait…",
    "دوبارہ جوڑا جا رہا ہے۔ انتظار کریں…",
    "Dobara connect ho raha hai. Intezar karein…",
    "بیا نښلول کېږي. انتظار وکړئ…",
  ),
  callFailed: c(
    "The call could not connect. Check your internet, then press “Try again”.",
    "کال نہیں جڑ سکی۔ اپنا انٹرنیٹ دیکھیں، پھر ’دوبارہ کوشش کریں‘ دبائیں۔",
    "Call connect nahi ho saki. Apna internet check karein, phir ‘Dobara koshish karein’ dabayein.",
    "کال ونه نښلېده. خپل انټرنېټ وګورئ، بیا ’بیا هڅه وکړئ‘ کېکاږئ.",
  ),
  leaveCall: c("Leave call", "کال چھوڑیں", "Call chhorein", "کال پرېږدئ"),
  noDevice: c(
    "No camera or microphone was found. Check that one is connected, or choose “Audio only”.",
    "کوئی کیمرہ یا مائیکروفون نہیں ملا۔ دیکھیں کہ کوئی لگا ہے، یا ’صرف آواز‘ چنیں۔",
    "Koi camera ya microphone nahi mila. Dekhein ke koi laga hai, ya ‘Sirf awaz’ chunein.",
    "هېڅ کمره یا مایکروفون ونه موندل شو. وګورئ چې یو یې لګېدلی وي، یا ’یوازې غږ‘ وټاکئ.",
  ),
  noCallsHere: c(
    "This browser cannot make video calls. Open this page in Chrome or Safari.",
    "اس براؤزر میں ویڈیو کال نہیں ہو سکتی۔ یہ صفحہ Chrome یا Safari میں کھولیں۔",
    "Is browser mein video call nahi ho sakti. Yeh page Chrome ya Safari mein kholein.",
    "په دې براوزر کې ویډیو کال نه کېږي. دا پاڼه په Chrome یا Safari کې پرانیزئ.",
  ),
  noMedia: c(
    "Camera or microphone access was refused.",
    "کیمرے یا مائیکروفون کی اجازت نہیں ملی۔",
    "Camera ya microphone ki ijazat nahi mili.",
    "کمرې یا مایکروفون ته اجازه ورنه کړل شوه.",
  ),

  // Records
  recordsLead: c(
    "Everything about your care in one place: your appointments, what you told us, and notes and medicines from your doctor.",
    "آپ کی صحت کی ہر چیز ایک جگہ: اپائنٹمنٹس، آپ کے بتائے ہوئے جوابات، اور ڈاکٹر کے نوٹس اور دوائیں۔",
    "Aap ki sehat ki har cheez aik jagah: appointments, aap ke bataye hue jawabat, aur doctor ke notes aur dawaein.",
    "ستاسو د روغتیا هر څه یو ځای: لیدنې، ستاسو ځوابونه، او د ډاکټر یادښتونه او درمل.",
  ),
  // The groups of the health record (added 2027-01-02)
  bookedVisits: c(
    "Booked appointments",
    "بک کی ہوئی اپائنٹمنٹس",
    "Book ki hui appointments",
    "ټاکل شوې لیدنې",
  ),
  unsentAnswers: c(
    "Answers you have not sent yet",
    "جوابات جو آپ نے ابھی نہیں بھیجے",
    "Jawabat jo aap ne abhi nahi bheje",
    "هغه ځوابونه چې تاسو لا نه دي لیږلي",
  ),
  pastVisits: c("Past visits", "پچھلی ملاقاتیں", "Pichli mulaqatein", "تېرې لیدنې"),
  pastVisitsLead: c(
    "Each visit starts with what you said was wrong. Press a visit to read what the doctor wrote.",
    "ہر ملاقات کے شروع میں آپ کی بتائی ہوئی تکلیف ہے۔ ڈاکٹر نے جو لکھا، وہ پڑھنے کے لیے ملاقات کو دبائیں۔",
    "Har mulaqat ke shuru mein aap ki batayi hui takleef hai. Doctor ne jo likha, wo parhne ke liye mulaqat ko dabayein.",
    "د هرې لیدنې په سر کې هغه ستونزه ده چې تاسو ویلې. د ډاکټر د لیکنې د لوستلو لپاره لیدنه کېکاږئ.",
  ),
  otherEntries: c(
    "Cancelled and missed visits, and other answers",
    "منسوخ یا رہ جانے والی ملاقاتیں اور دوسرے جوابات",
    "Mansookh ya reh jane wali mulaqatein aur doosre jawabat",
    "لغوه یا پاتې شوې لیدنې او نور ځوابونه",
  ),
  writtenBy: c(
    "Written by {doctor}",
    "{doctor} نے لکھا",
    "{doctor} ne likha",
    "{doctor} لیکلي",
  ),
  medicineCount: c(
    "Medicines: {count}",
    "دوائیں: {count}",
    "Dawaein: {count}",
    "درمل: {count}",
  ),
  conditionsYours: c(
    "In your own words, from your profile",
    "آپ کے اپنے الفاظ میں، آپ کے پروفائل سے",
    "Aap ke apne alfaaz mein, aap ke profile se",
    "ستاسو په خپلو ټکو کې، ستاسو له پروفایل څخه",
  ),
  conditionsNone: c(
    "Nothing written in your profile.",
    "آپ کے پروفائل میں کچھ نہیں لکھا۔",
    "Aap ke profile mein kuch nahi likha.",
    "ستاسو په پروفایل کې هېڅ نه دي لیکل شوي.",
  ),
  recordsPassword: c(
    "Your records open with your password. Type the password you sign in with.",
    "آپ کا ریکارڈ آپ کے پاس ورڈ سے کھلتا ہے۔ وہی پاس ورڈ لکھیں جس سے آپ سائن ان کرتے ہیں۔",
    "Aap ka record aap ke password se khulta hai. Wahi password likhein jis se aap sign in karte hain.",
    "ستاسو ریکارډ ستاسو په پټنوم پرانیستل کېږي. هغه پټنوم ولیکئ چې پرې ننوځئ.",
  ),
  // Files from earlier doctor visits
  filesTitle: c(
    "Files from earlier doctor visits",
    "ڈاکٹر کی پچھلی ملاقاتوں کی فائلیں",
    "Doctor ki pichli mulaqaton ki files",
    "د ډاکټر د پخوانیو لیدنو فایلونه",
  ),
  filesLead: c(
    "Add reports, prescriptions or test results that you already have. Take a photo of the paper, or choose a PDF, JPG or PNG file.",
    "جو رپورٹس، نسخے یا ٹیسٹ کے نتائج آپ کے پاس پہلے سے ہیں، وہ یہاں شامل کریں۔ کاغذ کی تصویر لیں، یا PDF، JPG یا PNG فائل چنیں۔",
    "Jo reports, nuskhe ya test ke nataij aap ke paas pehle se hain, wo yahan shamil karein. Kaghaz ki tasveer lein, ya PDF, JPG ya PNG file chunein.",
    "هغه راپورونه، نسخې یا د ټېسټ پایلې چې له مخکې یې لرئ، دلته ورزیات کړئ. د کاغذ انځور واخلئ، یا PDF، JPG یا PNG فایل وټاکئ.",
  ),
  filesAtOnce: c(
    "A file is saved as soon as you add it. Every doctor you have a coming appointment with can open it, until that appointment ends.",
    "فائل شامل کرتے ہی محفوظ ہو جاتی ہے۔ جس ڈاکٹر کے ساتھ آپ کی آنے والی اپائنٹمنٹ ہے، وہ اپائنٹمنٹ ختم ہونے تک اسے کھول سکتا ہے۔",
    "File shamil karte hi mehfooz ho jati hai. Jis doctor ke sath aap ki aane wali appointment hai, wo appointment khatam hone tak use khol sakta hai.",
    "فایل چې ورزیات کړئ سمدستي خوندي کېږي. هر ډاکټر چې تاسو ورسره راتلونکې لیدنه لرئ، د هغې لیدنې تر پایه یې پرانیستلی شي.",
  ),
  /** On other pages, to the box in Health records. */
  filesLink: c(
    "Add files from earlier visits",
    "پچھلی ملاقاتوں کی فائلیں شامل کریں",
    "Pichli mulaqaton ki files shamil karein",
    "د پخوانیو لیدنو فایلونه ورزیات کړئ",
  ),
  filesAdd: c("Add a file", "فائل شامل کریں", "File shamil karein", "فایل ورزیات کړئ"),
  filesAdding: c(
    "Adding {name}…",
    "{name} شامل ہو رہی ہے…",
    "{name} shamil ho rahi hai…",
    "{name} ورزیاتېږي…",
  ),
  filesSaved: c(
    "Saved files: {n}",
    "محفوظ فائلیں: {n}",
    "Mehfooz files: {n}",
    "خوندي فایلونه: {n}",
  ),
  removeFile: c("Remove", "ہٹائیں", "Hatayein", "لرې یې کړئ"),
  removeFileAsk: c(
    "Remove {name}? It is deleted for good, and no doctor can open it any more.",
    "{name} ہٹائیں؟ یہ ہمیشہ کے لیے مٹ جائے گی، اور کوئی ڈاکٹر اسے نہیں کھول سکے گا۔",
    "{name} hatayein? Ye hamesha ke liye mit jayegi, aur koi doctor use nahi khol sakega.",
    "{name} لرې کړئ؟ دا به د تل لپاره ړنګ شي، او هېڅ ډاکټر به یې نه شي پرانیستلی.",
  ),
  howKeptTitle: c(
    "How your records are kept and shared",
    "آپ کا ریکارڈ کیسے محفوظ ہوتا اور ڈاکٹر تک پہنچتا ہے",
    "Aap ka record kaise mehfooz hota aur doctor tak pohanchta hai",
    "ستاسو ریکارډ څنګه خوندي کېږي او ډاکټر ته رسېږي",
  ),
  howKeptSaved: c(
    "Your summary goes to the doctor of your appointment when you approve it. A file is saved as soon as you add it.",
    "آپ کا خلاصہ آپ کی منظوری پر آپ کی اپائنٹمنٹ والے ڈاکٹر کو جاتا ہے۔ فائل شامل کرتے ہی محفوظ ہو جاتی ہے۔",
    "Aap ka khulasa aap ki manzoori par aap ki appointment wale doctor ko jata hai. File shamil karte hi mehfooz ho jati hai.",
    "ستاسو لنډیز ستاسو په تایید سره د لیدنې ډاکټر ته ځي. فایل چې ورزیات کړئ سمدستي خوندي کېږي.",
  ),
  howKeptLink: c(
    "There is no link to copy or send. The doctor signs in to their own Shifa Flow account and finds your summary and files inside your appointment.",
    "کوئی لنک کاپی کرنے یا بھیجنے کی ضرورت نہیں۔ ڈاکٹر اپنے Shifa Flow اکاؤنٹ میں سائن ان کرتا ہے اور آپ کی اپائنٹمنٹ کے اندر آپ کا خلاصہ اور فائلیں دیکھتا ہے۔",
    "Koi link copy karne ya bhejne ki zaroorat nahi. Doctor apne Shifa Flow account mein sign in karta hai aur aap ki appointment ke andar aap ka khulasa aur files dekhta hai.",
    "د کوم لینک کاپي کولو یا لېږلو ته اړتیا نشته. ډاکټر خپل Shifa Flow حساب ته ننوځي او ستاسو د لیدنې دننه ستاسو لنډیز او فایلونه ویني.",
  ),
  howKeptPaid: c(
    "If the appointment has a fee, the doctor sees them after you pay.",
    "اگر اپائنٹمنٹ کی فیس ہے تو ڈاکٹر ادائیگی کے بعد یہ دیکھتا ہے۔",
    "Agar appointment ki fees hai to doctor adaigi ke baad ye dekhta hai.",
    "که لیدنه فیس لري، نو ډاکټر یې له پیسو ورکولو وروسته ویني.",
  ),
  howKeptDoctors: c(
    "A doctor you have a coming appointment with also sees your earlier visits. This closes when the appointment ends. Each doctor keeps only their own visits with you.",
    "جس ڈاکٹر کے ساتھ آپ کی آنے والی اپائنٹمنٹ ہے وہ آپ کی پچھلی ملاقاتیں بھی دیکھتا ہے۔ اپائنٹمنٹ ختم ہونے پر یہ بند ہو جاتا ہے۔ ہر ڈاکٹر کے پاس صرف آپ کے ساتھ اپنی ملاقاتیں رہتی ہیں۔",
    "Jis doctor ke sath aap ki aane wali appointment hai wo aap ki pichli mulaqatein bhi dekhta hai. Appointment khatam hone par ye band ho jata hai. Har doctor ke paas sirf aap ke sath apni mulaqatein rehti hain.",
    "هر ډاکټر چې تاسو ورسره راتلونکې لیدنه لرئ، ستاسو پخوانۍ لیدنې هم ویني. د لیدنې په پای کې دا بندېږي. له هر ډاکټر سره یوازې له تاسو سره خپلې لیدنې پاتې کېږي.",
  ),
  howKeptYou: c(
    "You can open everything at any time in Health records, with your password. There you can also remove a file.",
    "آپ سب کچھ کسی بھی وقت ”طبی ریکارڈ“ میں اپنے پاس ورڈ سے کھول سکتے ہیں۔ وہاں آپ فائل ہٹا بھی سکتے ہیں۔",
    "Aap sab kuch kisi bhi waqt “Tibbi record” mein apne password se khol sakte hain. Wahan aap file hata bhi sakte hain.",
    "تاسو هر څه هر وخت په «روغتیايي ریکارډ» کې په خپل پټنوم پرانیستلی شئ. هلته فایل لرې کولی هم شئ.",
  ),
  recordsOpen: c(
    "Show my records",
    "میرا ریکارڈ دکھائیں",
    "Mera record dikhayein",
    "زما ریکارډ وښایاست",
  ),
  wholeRecordTitle: c(
    "My whole health history",
    "میرا مکمل طبی ریکارڈ",
    "Mera poora tibbi record",
    "زما بشپړ روغتیايي ریکارډ",
  ),
  wholeRecordLead: c(
    "Everything from the day you opened your account until today, and your booked appointments. To see it, type the password you sign in with.",
    "اکاؤنٹ بننے کے دن سے آج تک سب کچھ، اور آپ کی بک کی ہوئی اپائنٹمنٹس۔ دیکھنے کے لیے وہی پاس ورڈ لکھیں جس سے آپ سائن ان کرتے ہیں۔",
    "Account banne ke din se aaj tak sab kuch, aur aap ki book ki hui appointments. Dekhne ke liye wahi password likhein jis se aap sign in karte hain.",
    "د حساب جوړېدو له ورځې تر نن پورې هر څه، او ستاسو ټاکل شوې لیدنې. د لیدلو لپاره هغه پټنوم ولیکئ چې پرې ننوځئ.",
  ),
  wholeRecordOpen: c(
    "Show my whole history",
    "مکمل ریکارڈ دکھائیں",
    "Poora record dikhayein",
    "بشپړ ریکارډ وښایاست",
  ),
  wholeRecordDays: c(
    "From {from} to {to}",
    "{from} سے {to} تک",
    "{from} se {to} tak",
    "له {from} څخه تر {to} پورې",
  ),
  wholeRecordConditions: c(
    "Known health conditions",
    "پہلے سے موجود بیماریاں",
    "Pehle se maujood bimariyan",
    "مخکینۍ ناروغۍ",
  ),
  noRecords: c(
    "Nothing here yet. Your appointments and answers will appear here.",
    "ابھی کچھ نہیں۔ آپ کی اپائنٹمنٹس اور جوابات یہاں نظر آئیں گے۔",
    "Abhi kuch nahi. Aap ki appointments aur jawabat yahan nazar aayenge.",
    "تر اوسه هېڅ نشته. ستاسو لیدنې او ځوابونه به دلته ښکاره شي.",
  ),
  doctorNotes: c(
    "Doctor's notes",
    "ڈاکٹر کے نوٹس",
    "Doctor ke notes",
    "د ډاکټر یادښتونه",
  ),
  assessment: c(
    "What the doctor found",
    "ڈاکٹر نے کیا دیکھا",
    "Doctor ne kya dekha",
    "ډاکټر څه وموندل",
  ),
  followUp: c(
    "What to do next",
    "آگے کیا کرنا ہے",
    "Aage kya karna hai",
    "وروسته څه کول",
  ),
  prescription: c("Prescription", "نسخہ", "Nuskha", "نسخه"),
  prescriptionWithdrawn: c(
    "Prescription withdrawn on {date}",
    "نسخہ {date} کو واپس لیا گیا",
    "Nuskha {date} ko wapas liya gaya",
    "نسخه په {date} بېرته واخیستل شوه",
  ),
  medicine: c("Medicine", "دوا", "Dawa", "درمل"),
  dose: c("Dose", "مقدار", "Miqdar", "اندازه"),
  frequency: c("How often", "کتنی بار", "Kitni baar", "څو ځله"),
  duration: c("For how long", "کب تک", "Kab tak", "تر کومه وخته"),
  instructions: c("Instructions", "ہدایات", "Hidayaat", "لارښوونې"),
  patient: c("Patient", "مریض", "Mareez", "ناروغ"),
  doctor: c("Doctor", "ڈاکٹر", "Doctor", "ډاکټر"),
  date: c("Date", "تاریخ", "Tareekh", "نېټه"),
  print: c("Print", "پرنٹ کریں", "Print karein", "چاپ کړئ"),
  recordsAnswers: c(
    "What you told us",
    "آپ نے جو بتایا",
    "Aap ne jo bataya",
    "تاسو چې څه ووې",
  ),
  answersNotFinished: c(
    "Not finished",
    "مکمل نہیں ہوئے",
    "Mukammal nahi hue",
    "بشپړ شوي نه دي",
  ),
  answersNotSent: c(
    "Not sent yet",
    "ابھی بھیجے نہیں گئے",
    "Abhi bheje nahi gaye",
    "تر اوسه نه دي لیږل شوي",
  ),
  answersSaved: c(
    "Saved, not sent to a doctor yet",
    "محفوظ ہیں، ڈاکٹر کو ابھی نہیں بھیجے",
    "Mehfooz hain, doctor ko abhi nahi bheje",
    "خوندي دي، ډاکټر ته تر اوسه نه دي لیږل شوي",
  ),
  answersSent: c(
    "Sent to your doctor",
    "ڈاکٹر کو بھیج دیے گئے",
    "Doctor ko bhej diye gaye",
    "ډاکټر ته ولیږل شول",
  ),
  answersReplaced: c(
    "Replaced by newer answers",
    "نئے جوابات نے جگہ لے لی",
    "Naye jawabat ne jagah le li",
    "نوي ځوابونو ځای ونیو",
  ),
  continueAnswers: c("Continue", "جاری رکھیں", "Jaari rakhein", "دوام ورکړئ"),
  openAnswers: c("Open", "کھولیں", "Kholein", "پرانیځئ"),

  // Forms
  fullName: c("Full name", "پورا نام", "Poora naam", "بشپړ نوم"),
  email: c("Email", "ای میل", "Email", "برېښنالیک"),
  mobile: c("Mobile number", "موبائل نمبر", "Mobile number", "د ګرځنده شمېره"),
  emailOrMobile: c(
    "Email or mobile number",
    "ای میل یا موبائل نمبر",
    "Email ya mobile number",
    "برېښنالیک یا د ګرځنده شمېره",
  ),
  password: c("Password", "پاس ورڈ", "Password", "پټنوم"),
  passwordHint: c(
    "At least 12 characters.",
    "کم از کم 12 حروف۔",
    "Kam az kam 12 haroof.",
    "لږ تر لږه ۱۲ توري.",
  ),
  contactHint: c(
    "Give an email, a mobile number, or both.",
    "ای میل، موبائل نمبر یا دونوں دیں۔",
    "Email, mobile number ya dono dein.",
    "برېښنالیک، ګرځنده شمېره یا دواړه ورکړئ.",
  ),
  newHere: c(
    "New here? Create an account",
    "نئے ہیں؟ اکاؤنٹ بنائیں",
    "Naye hain? Account banayein",
    "نوی یاست؟ حساب جوړ کړئ",
  ),
  haveAccount: c(
    "Already have an account? Sign in",
    "پہلے سے اکاؤنٹ ہے؟ سائن ان کریں",
    "Pehle se account hai? Sign in karein",
    "حساب لرئ؟ ننوځئ",
  ),
  dateOfBirth: c("Date of birth", "تاریخ پیدائش", "Tareekh-e-paidaish", "د زېږېدو نېټه"),
  gender: c("Gender", "جنس", "Jins", "جنس"),
  female: c("Female", "خاتون", "Khatoon", "ښځه"),
  male: c("Male", "مرد", "Mard", "نارینه"),
  other: c("Other", "دیگر", "Deegar", "بل"),
  preferNot: c(
    "Prefer not to say",
    "بتانا نہیں چاہتا",
    "Batana nahi chahta",
    "نه غواړم ووایم",
  ),
  knownConditions: c(
    "Known health conditions (optional)",
    "پہلے سے موجود بیماریاں (اختیاری)",
    "Pehle se maujood bimariyan (ikhtiyari)",
    "مخکینۍ ناروغۍ (اختیاري)",
  ),
  save: c("Save", "محفوظ کریں", "Mehfooz karein", "خوندي کړئ"),
  saved: c("Saved.", "محفوظ ہو گیا۔", "Mehfooz ho gaya.", "خوندي شو."),
  consentTitle: c(
    "Your permission to use AI",
    "اے آئی کے استعمال کی آپ کی اجازت",
    "AI ke istemal ki aap ki ijazat",
    "د AI کارولو لپاره ستاسو اجازه",
  ),
  consentGiven: c(
    "You have given your permission.",
    "آپ اجازت دے چکے ہیں۔",
    "Aap ijazat de chuke hain.",
    "تاسو اجازه ورکړې ده.",
  ),
  consentNotGiven: c(
    "You have not agreed to the text below.",
    "آپ نے نیچے دی گئی تحریر پر رضامندی نہیں دی۔",
    "Aap ne neeche di gayi tehreer par razamandi nahi di.",
    "تاسو لاندې متن نه دی منلی.",
  ),
  giveConsent: c("I agree", "میں متفق ہوں", "Main razi hoon", "زه منم"),
  withdrawConsent: c(
    "Take back my permission",
    "میری اجازت واپس لیں",
    "Meri ijazat wapas lein",
    "زما اجازه بېرته واخلئ",
  ),
  removeAccount: c(
    "Remove my account",
    "میرا اکاؤنٹ ختم کریں",
    "Mera account khatam karein",
    "زما حساب ړنګ کړئ",
  ),
  removeAccountBody: c(
    "This deletes your profile, answers, reports, files, visits, doctors' notes and prescriptions for good. Coming visits are cancelled and the doctor is told. You cannot undo this. Print anything you want to keep first.",
    "اس سے آپ کا پروفائل، جوابات، رپورٹس، فائلیں، اپائنٹمنٹس، ڈاکٹروں کے نوٹس اور نسخے ہمیشہ کے لیے مٹ جائیں گے۔ آنے والی اپائنٹمنٹس منسوخ ہوں گی اور ڈاکٹر کو بتا دیا جائے گا۔ یہ واپس نہیں ہو سکتا۔ جو رکھنا چاہیں پہلے پرنٹ کر لیں۔",
    "Is se aap ka profile, jawabat, reports, files, appointments, doctors ke notes aur nuskhe hamesha ke liye mit jayenge. Aane wali appointments cancel hongi aur doctor ko bata diya jayega. Ye wapas nahi ho sakta. Jo rakhna chahein pehle print kar lein.",
    "دا به ستاسو پروفایل، ځوابونه، راپورونه، فایلونه، لیدنې، د ډاکټرانو یادښتونه او نسخې د تل لپاره ړنګې کړي. راتلونکې لیدنې به لغوه شي او ډاکټر ته به وویل شي. دا بېرته نه شي کېدای. هغه څه چې ساتل یې غواړئ لومړی چاپ کړئ.",
  ),
  accountRemoved: c(
    "Your account and everything in it was deleted.",
    "آپ کا اکاؤنٹ اور اس میں موجود سب کچھ مٹا دیا گیا۔",
    "Aap ka account aur us mein maujood sab kuch mita diya gaya.",
    "ستاسو حساب او په هغه کې هر څه ړنګ شول.",
  ),

  // Notifications
  notice_patient_removed: c(
    "A patient deleted their account. Their visit with you was cancelled and the time is free again.",
    "ایک مریض نے اپنا اکاؤنٹ مٹا دیا۔ آپ کے ساتھ ان کی اپائنٹمنٹ منسوخ ہو گئی اور وقت پھر خالی ہے۔",
    "Ek mareez ne apna account mita diya. Aap ke saath un ki appointment cancel ho gayi aur waqt phir khali hai.",
    "یوه ناروغ خپل حساب ړنګ کړ. له تاسو سره یې لیدنه لغوه شوه او وخت بیا خالي دی.",
  ),
  notice_report_attached: c(
    "A patient sent their answers. Please read them before the call.",
    "مریض نے اپنے جوابات بھیج دیے ہیں۔ کال سے پہلے پڑھ لیں۔",
    "Mareez ne apne jawabat bhej diye hain. Call se pehle parh lein.",
    "ناروغ خپل ځوابونه لیږلي دي. له کال مخکې یې ولولئ.",
  ),
  notice_report_changed: c(
    "A patient changed the answers they sent you. Please read them again before the call.",
    "مریض نے آپ کو بھیجے ہوئے جوابات بدل دیے ہیں۔ کال سے پہلے دوبارہ پڑھ لیں۔",
    "Mareez ne aap ko bheje hue jawabat badal diye hain. Call se pehle dobara parh lein.",
    "ناروغ تاسو ته لیږلي ځوابونه بدل کړي دي. له کال مخکې یې بیا ولولئ.",
  ),
  notice_appointment_booked: c(
    "A visit was booked.",
    "اپائنٹمنٹ بک ہوئی۔",
    "Appointment book hui.",
    "یوه لیدنه ونیول شوه.",
  ),
  notice_appointment_cancelled: c(
    "A visit was cancelled.",
    "اپائنٹمنٹ منسوخ ہوئی۔",
    "Appointment cancel hui.",
    "یوه لیدنه لغوه شوه.",
  ),
  notice_appointment_lapsed: c(
    "Your visit was not paid in time, and another patient booked it. Please book another time.",
    "آپ کی اپائنٹمنٹ کی ادائیگی وقت پر نہیں ہوئی اور وہ وقت کسی اور مریض نے بک کر لیا۔ براہ کرم دوسرا وقت بک کریں۔",
    "Aap ki appointment ki adaigi waqt par nahi hui aur woh waqt kisi aur mareez ne book kar liya. Meharbani kar ke doosra waqt book karein.",
    "ستاسو د لیدنې پیسې پر وخت ورنه کړل شوې او هغه وخت بل ناروغ ونیو. مهرباني وکړئ بل وخت ونیسئ.",
  ),
  notice_appointment_rescheduled: c(
    "A visit was moved to a new time.",
    "اپائنٹمنٹ کا وقت بدل گیا۔",
    "Appointment ka waqt badal gaya.",
    "د لیدنې وخت بدل شو.",
  ),
  notice_appointment_missed: c(
    "Your visit was marked as missed. You can book another time.",
    "آپ کی اپائنٹمنٹ چھوٹی ہوئی لکھی گئی ہے۔ آپ دوسرا وقت بک کر سکتے ہیں۔",
    "Aap ki appointment chhooti hui likhi gayi hai. Aap doosra waqt book kar sakte hain.",
    "ستاسو لیدنه د ورکې شوې په توګه لیکل شوې. تاسو بل وخت نیولای شئ.",
  ),
  notice_prescription_issued: c(
    "A prescription is ready in your health records.",
    "نسخہ آپ کے طبی ریکارڈ میں موجود ہے۔",
    "Nuskha aap ke tibbi record mein maujood hai.",
    "نسخه ستاسو په روغتیايي ریکارډ کې شته.",
  ),
  notice_prescription_withdrawn: c(
    "A prescription in your health records was withdrawn.",
    "آپ کے طبی ریکارڈ کا ایک نسخہ واپس لے لیا گیا۔",
    "Aap ke tibbi record ka ek nuskha wapas le liya gaya.",
    "ستاسو په روغتیايي ریکارډ کې یو نسخه بېرته واخیستل شوه.",
  ),
  // For a notification kind this release has no wording for, e.g. one written by a newer release.
  notice_other: c(
    "You have a new update.",
    "آپ کے لیے ایک نئی اطلاع ہے۔",
    "Aap ke liye ek nayi ittila hai.",
    "تاسو ته نوې خبرتیا شته.",
  ),
  notice_doctor_approved: c(
    "Your doctor account is verified.",
    "آپ کا ڈاکٹر اکاؤنٹ تصدیق ہو گیا ہے۔",
    "Aap ka doctor account verify ho gaya hai.",
    "ستاسو د ډاکټر حساب تایید شو.",
  ),
  notice_doctor_rejected: c(
    "Your verification was not accepted.",
    "آپ کی تصدیق منظور نہیں ہوئی۔",
    "Aap ki tasdeeq manzoor nahi hui.",
    "ستاسو تایید ونه منل شو.",
  ),
  notice_doctor_suspended: c(
    "Your doctor account is suspended.",
    "آپ کا ڈاکٹر اکاؤنٹ معطل ہے۔",
    "Aap ka doctor account muattal hai.",
    "ستاسو د ډاکټر حساب ځنډول شوی.",
  ),

  // Refused requests
  err_invalid_document: c(
    "This file could not be read. Choose a PDF, JPG or PNG file, or take a photo of the paper.",
    "یہ فائل نہیں پڑھی جا سکی۔ PDF، JPG یا PNG فائل چنیں، یا کاغذ کی تصویر لیں۔",
    "Ye file nahi parhi ja saki. PDF, JPG ya PNG file chunein, ya kaghaz ki tasveer lein.",
    "دا فایل ونه لوستل شو. PDF، JPG یا PNG فایل وټاکئ، یا د کاغذ انځور واخلئ.",
  ),
  err_document_too_large: c(
    "This file is larger than 3 MB. Choose a smaller one, or take a photo of each page.",
    "یہ فائل 3 MB سے بڑی ہے۔ چھوٹی فائل چنیں، یا ہر صفحے کی تصویر لیں۔",
    "Ye file 3 MB se bari hai. Chhoti file chunein, ya har safhe ki tasveer lein.",
    "دا فایل له 3 MB لوی دی. کوچنی فایل وټاکئ، یا د هرې پاڼې انځور واخلئ.",
  ),
  err_too_many_files: c(
    "You can keep 10 files. To add another, remove one in Health records first.",
    "آپ 10 فائلیں رکھ سکتے ہیں۔ نئی فائل شامل کرنے کے لیے پہلے ”طبی ریکارڈ“ میں ایک ہٹائیں۔",
    "Aap 10 files rakh sakte hain. Nayi file shamil karne ke liye pehle “Tibbi record” mein aik hatayein.",
    "تاسو 10 فایلونه ساتلی شئ. د نوي فایل لپاره لومړی په «روغتیايي ریکارډ» کې یو لرې کړئ.",
  ),
  err_files_full: c(
    "No more files can be saved at the moment. Show the paper to the doctor during your call.",
    "اس وقت مزید فائلیں محفوظ نہیں ہو سکتیں۔ کاغذ کال کے دوران ڈاکٹر کو دکھائیں۔",
    "Is waqt mazeed files mehfooz nahi ho saktin. Kaghaz call ke dauran doctor ko dikhayein.",
    "اوس نور فایلونه نه شي خوندي کېدای. کاغذ د کال پر مهال ډاکټر ته وښایاست.",
  ),
  err_server_error: c(
    "Something went wrong. Please try again.",
    "کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔",
    "Kuch ghalat ho gaya. Dobara koshish karein.",
    "یو څه غلط شول. بیا هڅه وکړئ.",
  ),
  err_not_signed_in: c(
    "Please sign in again.",
    "براہِ کرم دوبارہ سائن ان کریں۔",
    "Baraye meharbani dobara sign in karein.",
    "مهرباني وکړئ بیا ننوځئ.",
  ),
  err_forbidden: c(
    "You cannot do that.",
    "آپ یہ نہیں کر سکتے۔",
    "Aap ye nahi kar sakte.",
    "تاسو دا نشئ کولای.",
  ),
  err_invalid_credentials: c(
    "Wrong email, mobile number or password. Please try again.",
    "ای میل، موبائل نمبر یا پاس ورڈ غلط ہے۔ دوبارہ کوشش کریں۔",
    "Email, mobile number ya password ghalat hai. Dobara koshish karein.",
    "برېښنالیک، ګرځنده شمېره یا پټنوم غلط دی. بیا هڅه وکړئ.",
  ),
  err_wrong_password: c(
    "That password is not right.",
    "یہ پاس ورڈ درست نہیں۔",
    "Ye password durust nahi.",
    "دا پټنوم سم نه دی.",
  ),
  err_password_needed: c(
    "Open your summary again with your password.",
    "اپنا خلاصہ دوبارہ اپنے پاس ورڈ سے کھولیں۔",
    "Apna khulasa dobara apne password se kholein.",
    "خپل لنډیز بیا په خپل پټنوم پرانیزئ.",
  ),
  err_account_disabled: c(
    "This account has been turned off.",
    "یہ اکاؤنٹ بند کر دیا گیا ہے۔",
    "Ye account band kar diya gaya hai.",
    "دا حساب بند شوی دی.",
  ),
  err_invalid_name: c(
    "Enter your name.",
    "اپنا نام لکھیں۔",
    "Apna naam likhein.",
    "خپل نوم ولیکئ.",
  ),
  err_invalid_email: c(
    "Check the email address.",
    "ای میل پتہ دیکھیں۔",
    "Email address check karein.",
    "برېښنالیک وګورئ.",
  ),
  err_invalid_mobile: c(
    "Check the mobile number.",
    "موبائل نمبر دیکھیں۔",
    "Mobile number check karein.",
    "د ګرځنده شمېره وګورئ.",
  ),
  err_contact_required: c(
    "Give an email or a mobile number.",
    "ای میل یا موبائل نمبر دیں۔",
    "Email ya mobile number dein.",
    "برېښنالیک یا ګرځنده شمېره ورکړئ.",
  ),
  err_weak_password: c(
    "Use at least 12 characters.",
    "کم از کم 12 حروف استعمال کریں۔",
    "Kam az kam 12 haroof istemal karein.",
    "لږ تر لږه ۱۲ توري وکاروئ.",
  ),
  err_duplicate_account: c(
    "An account with these details already exists.",
    "ان تفصیلات سے اکاؤنٹ پہلے سے موجود ہے۔",
    "In tafseelat se account pehle se maujood hai.",
    "په دې معلومات حساب له مخکې شته.",
  ),
  err_consent_required: c(
    "We need your permission first.",
    "پہلے آپ کی اجازت ضروری ہے۔",
    "Pehle aap ki ijazat zaroori hai.",
    "لومړی ستاسو اجازه اړینه ده.",
  ),
  err_rate_limited: c(
    "Too many attempts. Wait a minute and try again.",
    "بہت زیادہ کوششیں۔ ایک منٹ بعد دوبارہ کریں۔",
    "Bohat zyada koshishein. Aik minute baad dobara karein.",
    "ډېرې هڅې. یوه دقیقه وروسته بیا هڅه وکړئ.",
  ),
  err_rate_limited_later: c(
    "Try again in a few minutes.",
    "چند منٹ بعد دوبارہ کوشش کریں۔",
    "Chand minute baad dobara koshish karein.",
    "یو څو دقیقې وروسته بیا هڅه وکړئ.",
  ),
  err_voice_limit: c(
    "You have used all your voice recordings for today. Please type instead, or record again tomorrow.",
    "آج کی آواز کی ریکارڈنگ کی حد پوری ہو گئی ہے۔ براہِ کرم لکھ کر بتائیں، یا کل دوبارہ ریکارڈ کریں۔",
    "Aaj ki awaaz ki recording ki had poori ho gayi hai. Baraye meharbani likh kar batayein, ya kal dobara record karein.",
    "د نن ورځې د غږ ثبتولو حد پوره شوی دی. مهرباني وکړئ ولیکئ، یا سبا بیا ثبت کړئ.",
  ),
  err_consent_changed: c(
    "The text of the permission has changed. Load this page again and read the new text.",
    "اجازت کی تحریر بدل گئی ہے۔ یہ صفحہ دوبارہ کھولیں اور نئی تحریر پڑھیں۔",
    "Ijazat ki tehreer badal gayi hai. Ye safha dobara kholein aur nayi tehreer parhein.",
    "د اجازې متن بدل شوی دی. دا پاڼه بیا پرانیزئ او نوی متن ولولئ.",
  ),
  err_translation_limit: c(
    "You have used all your translations for today. Try again tomorrow.",
    "آج کے ترجموں کی حد پوری ہو گئی ہے۔ کل دوبارہ کوشش کریں۔",
    "Aaj ke tarjumon ki had poori ho gayi hai. Kal dobara koshish karein.",
    "د نن ورځې د ژباړو حد پوره شوی دی. سبا بیا هڅه وکړئ.",
  ),
  err_empty_description: c(
    "Type what is wrong, or press the Voice button and speak.",
    "اپنا مسئلہ لکھیں، یا ’آواز‘ بٹن دبا کر بولیں۔",
    "Apna masla likhein, ya ‘Awaaz’ button daba kar bolein.",
    "خپله ستونزه ولیکئ، یا د ’غږ‘ تڼۍ ووهئ او ووایاست.",
  ),
  err_too_long: c(
    "That is too long. Please shorten it.",
    "یہ بہت لمبا ہے۔ مختصر کریں۔",
    "Ye bohat lamba hai. Mukhtasar karein.",
    "دا ډېر اوږد دی. لنډ یې کړئ.",
  ),
  err_empty_answer: c(
    "Write an answer, or skip the question.",
    "جواب لکھیں یا سوال چھوڑ دیں۔",
    "Jawab likhein ya sawal chhor dein.",
    "ځواب ولیکئ یا پوښتنه پرېږدئ.",
  ),
  err_stale_question: c(
    "This question was already answered. The page has been refreshed.",
    "اس سوال کا جواب پہلے دیا جا چکا ہے۔",
    "Is sawal ka jawab pehle diya ja chuka hai.",
    "دا پوښتنه له مخکې ځواب شوې ده.",
  ),
  err_transcribe_failed: c(
    "The voice could not be turned into text. Please type instead.",
    "آواز تحریر میں نہیں بدل سکی۔ براہِ کرم لکھیں۔",
    "Awaz likhai mein nahi badal saki. Baraye meharbani likhein.",
    "غږ په لیکنه وانه ووښت. مهرباني وکړئ ولیکئ.",
  ),
  err_read_aloud_failed: c(
    "The question could not be read aloud. Please read it on the screen.",
    "سوال بول کر نہیں سنایا جا سکا۔ براہِ کرم اسے اسکرین پر پڑھیں۔",
    "Sawal bol kar nahi sunaya ja saka. Baraye meharbani use screen par parhein.",
    "پوښتنه په غږ ونه لوستل شوه. مهرباني وکړئ په سکرین یې ولولئ.",
  ),
  err_already_saved: c(
    "You already saved these answers. Open your summary to change a line.",
    "آپ یہ جوابات پہلے ہی محفوظ کر چکے ہیں۔ کوئی لائن بدلنے کے لیے اپنا خلاصہ کھولیں۔",
    "Aap ye jawabat pehle hi mehfooz kar chuke hain. Koi line badalne ke liye apna khulasa kholein.",
    "تاسو دا ځوابونه مخکې خوندي کړي دي. د کومې کرښې د بدلولو لپاره خپل لنډیز پرانیزئ.",
  ),
  err_already_sent: c(
    "These answers were sent to a doctor, so they cannot be removed.",
    "یہ جوابات ڈاکٹر کو بھیجے جا چکے ہیں، اس لیے ہٹائے نہیں جا سکتے۔",
    "Ye jawabat doctor ko bheje ja chuke hain, is liye hataye nahi ja sakte.",
    "دا ځوابونه ډاکټر ته لیږل شوي دي، ځکه نه شي لرې کېدای.",
  ),
  err_already_reviewed: c(
    "The doctor has already read this, so you cannot change it now.",
    "ڈاکٹر یہ پڑھ چکا ہے، اب آپ اسے بدل نہیں سکتے۔",
    "Doctor ye parh chuka hai, ab aap ise badal nahi sakte.",
    "ډاکټر دا لوستلی، اوس یې نشئ بدلولی.",
  ),
  err_not_found: c(
    "That could not be found.",
    "یہ نہیں ملا۔",
    "Ye nahi mila.",
    "دا ونه موندل شو.",
  ),
  err_slot_taken: c(
    "Someone else just took that time. Choose another.",
    "یہ وقت ابھی کسی اور نے لے لیا۔ دوسرا منتخب کریں۔",
    "Ye waqt abhi kisi aur ne le liya. Doosra chunein.",
    "دا وخت همدا اوس بل چا ونیو. بل وټاکئ.",
  ),
  err_slot_in_past: c(
    "That time has passed.",
    "وہ وقت گزر چکا ہے۔",
    "Wo waqt guzar chuka hai.",
    "هغه وخت تېر شوی.",
  ),
  err_patient_busy: c(
    "You already have a visit at that time.",
    "اس وقت آپ کی اپائنٹمنٹ پہلے سے ہے۔",
    "Is waqt aap ki appointment pehle se hai.",
    "په دې وخت مو بله لیدنه ده.",
  ),
  err_doctor_not_approved: c(
    "This doctor is not available.",
    "یہ ڈاکٹر دستیاب نہیں۔",
    "Ye doctor dastyab nahi.",
    "دا ډاکټر شتون نه لري.",
  ),
  err_report_already_attached: c(
    "Those answers are already with another appointment.",
    "یہ جوابات دوسری اپائنٹمنٹ کے ساتھ جا چکے ہیں۔",
    "Ye jawabat doosri appointment ke saath ja chuke hain.",
    "دا ځوابونه له بلې لیدنې سره لیږل شوي.",
  ),
  err_report_not_submitted: c(
    "Send your answers first.",
    "پہلے اپنے جوابات بھیجیں۔",
    "Pehle apne jawabat bhejein.",
    "لومړی خپل ځوابونه ولیږئ.",
  ),
  err_too_late_to_add_report: c(
    "It is too close to your appointment to add answers now. Tell the doctor in the call instead.",
    "اپائنٹمنٹ کا وقت قریب ہے، اب جوابات شامل نہیں ہو سکتے۔ کال میں ڈاکٹر کو خود بتا دیں۔",
    "Appointment ka waqt qareeb hai, ab jawabat shamil nahi ho sakte. Call mein doctor ko khud bata dein.",
    "د لیدنې وخت نژدې دی، اوس ځوابونه نشي زیاتیدای. په کال کې ډاکټر ته ووایاست.",
  ),
  err_appointment_has_report: c(
    "This appointment already has answers sent to the doctor.",
    "اس اپائنٹمنٹ کے جوابات ڈاکٹر کو پہلے ہی بھیجے جا چکے ہیں۔",
    "Is appointment ke jawabat doctor ko pehle hi bheje ja chuke hain.",
    "دې لیدنې ته ځوابونه مخکې له مخکې ډاکټر ته لیږل شوي دي.",
  ),
  err_not_confirmed: c(
    "You cannot do that for this appointment any more.",
    "اس اپائنٹمنٹ پر اب یہ ممکن نہیں۔",
    "Is appointment par ab ye mumkin nahi.",
    "په دې لیدنه اوس دا ممکن نه دي.",
  ),
  err_too_late_to_reschedule: c(
    "A visit can be moved only until two hours before it.",
    "وقت صرف دو گھنٹے پہلے تک بدلا جا سکتا ہے۔",
    "Waqt sirf do ghante pehle tak badla ja sakta hai.",
    "وخت یوازې تر دوه ساعته مخکې بدلېدای شي.",
  ),
  err_too_early: c(
    "The call opens ten minutes before your time.",
    "کال آپ کے وقت سے دس منٹ پہلے کھلتی ہے۔",
    "Call aap ke waqt se das minute pehle khulti hai.",
    "کال ستاسو له وخته لس دقیقې مخکې خلاصېږي.",
  ),
  err_visit_completed: c(
    "This visit has ended.",
    "یہ اپائنٹمنٹ ختم ہو چکی ہے۔",
    "Ye appointment khatam ho chuki hai.",
    "دا لیدنه پای ته رسېدلې ده.",
  ),
  err_visit_cancelled: c(
    "This visit was cancelled.",
    "یہ اپائنٹمنٹ منسوخ ہو گئی تھی۔",
    "Ye appointment cancel ho gayi thi.",
    "دا لیدنه لغوه شوې وه.",
  ),
  err_call_over: c(
    "The time for this call has passed.",
    "اس کال کا وقت گزر چکا ہے۔",
    "Is call ka waqt guzar chuka hai.",
    "د دې کال وخت تېر شوی.",
  ),
  err_report_not_reviewed: c(
    "The report must be reviewed first.",
    "پہلے رپورٹ کا جائزہ ضروری ہے۔",
    "Pehle report ka jaiza zaroori hai.",
    "لومړی باید راپور وکتل شي.",
  ),
  err_invalid_date_of_birth: c(
    "Check the date of birth.",
    "تاریخ پیدائش دیکھیں۔",
    "Tareekh-e-paidaish check karein.",
    "د زېږېدو نېټه وګورئ.",
  ),

  // Contact verification
  verifyTitle: c(
    "Confirm your contact",
    "اپنا رابطہ تصدیق کریں",
    "Apna rabta tasdeeq karein",
    "خپل اړیکه تایید کړئ",
  ),
  verifyLead: c(
    "Enter the 6-digit code to confirm your e-mail or mobile number. You can book a doctor once this is done.",
    "اپنے ای میل یا موبائل نمبر کی تصدیق کے لیے 6 ہندسوں کا کوڈ درج کریں۔ اس کے بعد آپ ڈاکٹر بُک کر سکیں گے۔",
    "Apne email ya mobile number ki tasdeeq ke liye 6 hindson ka code darj karein. Is ke baad aap doctor book kar sakein ge.",
    "د خپل ایمیل یا موبایل شمېرې د تایید لپاره ۶ عددي کوډ ولیکئ. له دې وروسته تاسو ډاکټر ټاکلی شئ.",
  ),
  sendCode: c(
    "Send me a code",
    "مجھے کوڈ بھیجیں",
    "Mujhe code bhejein",
    "ماته کوډ راولېږئ",
  ),
  codeLabel: c("6-digit code", "6 ہندسوں کا کوڈ", "6 hindson ka code", "۶ عددي کوډ"),
  confirm: c("Confirm", "تصدیق کریں", "Tasdeeq karein", "تایید کړئ"),
  testModeCode: c(
    "Test mode: your code is",
    "ٹیسٹ موڈ: آپ کا کوڈ ہے",
    "Test mode: aap ka code hai",
    "ازمایښتي حالت: ستاسو کوډ دی",
  ),
  testModeNote: c(
    "While Shifa Flow is being tested, codes are shown here. Later they will be sent to your e-mail or mobile.",
    "جب تک Shifa Flow کی آزمائش ہو رہی ہے، کوڈ یہیں دکھائے جاتے ہیں۔ بعد میں یہ آپ کے ای میل یا موبائل پر بھیجے جائیں گے۔",
    "Jab tak Shifa Flow ki azmaish ho rahi hai, code yahin dikhaye jaate hain. Baad mein ye aap ke email ya mobile par bheje jayenge.",
    "ترڅو چې Shifa Flow ازمول کیږي، کوډونه دلته ښودل کیږي. وروسته به ستاسو ایمیل یا موبایل ته ولیږل شي.",
  ),
  err_verification_required: c(
    "Please confirm your e-mail or mobile number first.",
    "پہلے اپنے ای میل یا موبائل نمبر کی تصدیق کریں۔",
    "Pehle apne email ya mobile number ki tasdeeq karein.",
    "لومړی خپل ایمیل یا موبایل شمېره تایید کړئ.",
  ),
  err_invalid_code: c(
    "That code is not right.",
    "یہ کوڈ درست نہیں۔",
    "Ye code durust nahi.",
    "دا کوډ سم نه دی.",
  ),
  err_code_expired: c(
    "That code has expired. Ask for a new one.",
    "اس کوڈ کی مدت ختم ہو گئی۔ نیا کوڈ منگوائیں۔",
    "Is code ki muddat khatam ho gayi. Naya code mangwayein.",
    "دا کوډ پای ته ورسید. نوی کوډ وغواړئ.",
  ),
  err_too_many_attempts: c(
    "Too many wrong tries. Ask for a new code.",
    "بہت زیادہ غلط کوششیں۔ نیا کوڈ منگوائیں۔",
    "Bohat zyada ghalat koshishein. Naya code mangwayein.",
    "ډېرې غلطې هڅې. نوی کوډ وغواړئ.",
  ),
  err_already_verified: c(
    "Your contact is already confirmed.",
    "آپ کا رابطہ پہلے ہی تصدیق شدہ ہے۔",
    "Aap ka rabta pehle hi tasdeeq shuda hai.",
    "ستاسو اړیکه مخکې تایید شوې ده.",
  ),

  // The visit: book, describe, check, pay
  visitTitle: c("Your visit", "آپ کی ملاقات", "Aap ki mulaqat", "ستاسو لیدنه"),
  stepBooked: c("Booked", "بُک ہو گئی", "Book ho gayi", "ټاکل شوې"),
  stepDescribe: c(
    "Describe your symptoms",
    "اپنی علامات بیان کریں",
    "Apni alamaat bayan karein",
    "خپلې نښې ووایئ",
  ),
  stepReview: c(
    "Check your summary",
    "اپنا خلاصہ دیکھیں",
    "Apna khulasa dekhein",
    "خپل لنډیز وګورئ",
  ),
  stepPay: c("Pay", "ادائیگی کریں", "Adaigi karein", "پیسې ورکړئ"),
  stepSent: c(
    "Sent to your doctor",
    "ڈاکٹر کو بھیج دیا گیا",
    "Doctor ko bhej diya gaya",
    "ډاکټر ته ولېږل شو",
  ),
  startDescribing: c(
    "Describe your symptoms",
    "علامات بیان کریں",
    "Alamaat bayan karein",
    "نښې ووایئ",
  ),
  openDraft: c("Open the summary", "خلاصہ کھولیں", "Khulasa kholein", "لنډیز پرانیزئ"),
  payTitle: c(
    "Pay for your appointment",
    "اپنی ملاقات کی ادائیگی کریں",
    "Apni mulaqat ki adaigi karein",
    "د خپلې لیدنې پیسې ورکړئ",
  ),
  payNow: c("Pay now", "ابھی ادائیگی کریں", "Abhi adaigi karein", "همدا اوس پیسې ورکړئ"),
  payFee: c("Consultation fee", "مشورے کی فیس", "Mashwaray ki fees", "د مشورې فیس"),
  payBy: c(
    "Pay by {time}, Pakistan time, to keep this time.",
    "یہ وقت اپنے لیے رکھنے کے لیے {time} تک ادائیگی کریں، پاکستانی وقت۔",
    "Ye waqt apne liye rakhne ke liye {time} tak adaigi karein, Pakistan ka waqt.",
    "د دې وخت د ساتلو لپاره تر {time} پورې پیسې ورکړئ، د پاکستان وخت.",
  ),
  payLate: c(
    "This visit is not paid yet, so other patients can now book its time. Pay now to keep it.",
    "اس ملاقات کی ادائیگی ابھی نہیں ہوئی، اس لیے اب دوسرے مریض یہ وقت بک کر سکتے ہیں۔ اسے رکھنے کے لیے ابھی ادائیگی کریں۔",
    "Is mulaqat ki adaigi abhi nahi hui, is liye ab doosre mareez ye waqt book kar sakte hain. Ise rakhne ke liye abhi adaigi karein.",
    "د دې لیدنې پیسې لا نه دي ورکړل شوې، نو اوس نور ناروغان دا وخت نیولای شي. د ساتلو لپاره یې همدا اوس پیسې ورکړئ.",
  ),
  payTestMode: c(
    "Demo payment: no real money is taken.",
    "ڈیمو ادائیگی: کوئی حقیقی رقم نہیں لی جاتی۔",
    "Demo adaigi: koi haqeeqi raqam nahi li jaati.",
    "ازمایښتي تادیه: هېڅ ریښتینې پیسې نه اخیستل کیږي.",
  ),
  payFirst: c(
    "Your doctor receives your report only after you pay.",
    "ادائیگی کے بعد ہی آپ کی رپورٹ ڈاکٹر کو ملتی ہے۔",
    "Adaigi ke baad hi aap ki report doctor ko milti hai.",
    "ستاسو راپور یوازې له پیسو ورکولو وروسته ډاکټر ته رسیږي.",
  ),
  paid: c("Paid", "ادائیگی ہو گئی", "Adaigi ho gayi", "پیسې ورکړل شوې"),
  paidDone: c(
    "Paid. Your report has gone to your doctor.",
    "ادائیگی ہو گئی۔ آپ کی رپورٹ ڈاکٹر کو بھیج دی گئی۔",
    "Adaigi ho gayi. Aap ki report doctor ko bhej di gayi.",
    "پیسې ورکړل شوې. ستاسو راپور ډاکټر ته ولېږل شو.",
  ),
  processDone: c(
    "Process completed",
    "عمل مکمل ہو گیا",
    "Amal mukammal ho gaya",
    "پروسه بشپړه شوه",
  ),
  waitForVisit: c(
    "Now wait for your appointment",
    "اب اپنی ملاقات کے وقت کا انتظار کریں",
    "Ab apni mulaqat ke waqt ka intezar karein",
    "اوس د خپلې لیدنې وخت ته انتظار وکړئ",
  ),
  notice_appointment_paid: c(
    "A visit was paid for.",
    "ایک ملاقات کی ادائیگی ہو گئی۔",
    "Ek mulaqat ki adaigi ho gayi.",
    "د یوې لیدنې پیسې ورکړل شوې.",
  ),
  err_payment_required: c(
    "The patient has not paid yet.",
    "مریض نے ابھی ادائیگی نہیں کی۔",
    "Mareez ne abhi adaigi nahi ki.",
    "ناروغ تر اوسه پیسې نه دي ورکړي.",
  ),
  err_consent_withdrawn: c(
    "There is no permission from the patient now, so nothing more is sent to the translation service.",
    "اس وقت مریض کی اجازت موجود نہیں، اس لیے ترجمے کی سروس کو مزید کچھ نہیں بھیجا جاتا۔",
    "Is waqt mareez ki ijazat maujood nahi, is liye tarjume ki service ko mazeed kuch nahi bheja jata.",
    "اوس د ناروغ اجازه نشته، ځکه د ژباړې خدمت ته نور څه نه لېږل کېږي.",
  ),
  err_translation_failed: c(
    "The translation did not work now. Please try again later.",
    "ابھی ترجمہ نہیں ہو سکا۔ براہِ کرم بعد میں دوبارہ کوشش کریں۔",
    "Abhi tarjuma nahi ho saka. Baraye meharbani baad mein dobara koshish karein.",
    "اوس ژباړه ونه شوه. مهرباني وکړئ وروسته بیا هڅه وکړئ.",
  ),
  err_payment_failed: c(
    "The payment did not go through. Please try again.",
    "ادائیگی نہیں ہو سکی۔ دوبارہ کوشش کریں۔",
    "Adaigi nahi ho saki. Dobara koshish karein.",
    "تادیه ونه شوه. بیا هڅه وکړئ.",
  ),
  err_already_paid: c(
    "This visit is already paid.",
    "اس ملاقات کی ادائیگی ہو چکی ہے۔",
    "Is mulaqat ki adaigi ho chuki hai.",
    "د دې لیدنې پیسې مخکې ورکړل شوې دي.",
  ),
  err_payment_not_found: c(
    "That payment was not found.",
    "یہ ادائیگی نہیں ملی۔",
    "Ye adaigi nahi mili.",
    "دا تادیه ونه موندل شوه.",
  ),

  // The summary: the main complaint, then these two blocks
  blockAnswersTitle: c(
    "Questions and answers",
    "سوالات اور جوابات",
    "Sawalat aur jawabat",
    "پوښتنې او ځوابونه",
  ),
  blockAnswersHint: c(
    "Only what you told us. Nothing here is a diagnosis.",
    "صرف وہ جو آپ نے بتایا۔ اس میں کوئی تشخیص نہیں۔",
    "Sirf wo jo aap ne bataya. Is mein koi tashkhees nahi.",
    "یوازې هغه چې تاسو ویلي. دلته هېڅ تشخیص نشته.",
  ),
  blockWordsTitle: c(
    "Your own words",
    "آپ کے اپنے الفاظ",
    "Aap ke apne alfaaz",
    "ستاسو خپلې خبرې",
  ),
  blockWordsHint: c(
    "Exactly as you wrote or said them. The marked parts are used above.",
    "بالکل ویسے جیسے آپ نے لکھے یا کہے۔ نشان لگے حصے اوپر استعمال ہوئے ہیں۔",
    "Bilkul waise jaise aap ne likhe ya kahe. Nishan lage hisse upar istemal hue hain.",
    "په همغه ډول چې تاسو ولیکلې یا وویلې. نښه شوې برخې پورته کارول شوې دي.",
  ),
  notMentioned: c("Not mentioned", "ذکر نہیں کیا", "Zikr nahi kiya", "نه دی یاد شوی"),

  // The lifelong medical log
  logAccountCreated: c(
    "Account created. Your log starts here.",
    "اکاؤنٹ بنا۔ آپ کا ریکارڈ یہاں سے شروع ہوتا ہے۔",
    "Account bana. Aap ka record yahan se shuru hota hai.",
    "حساب جوړ شو. ستاسو ریکارډ له دې ځایه پیلیږي.",
  ),
} satisfies Record<string, Copy>;

export type CopyKey = keyof typeof APP_COPY;

export function translator(locale: Locale) {
  return (key: CopyKey): string => APP_COPY[key][locale];
}

/** Who reads a record card. A doctor keeps the clinical wording, a patient gets plain words. */
export type Audience = "patient" | "doctor";

const DOCTOR_RECORD_WORDS: Partial<Record<CopyKey, string>> = {
  assessment: "Doctor's assessment",
  followUp: "Follow-up",
  frequency: "Frequency",
  duration: "Duration",
  registrationNumber: "Registration number",
  reportTitle: "Symptom report",
};

/** A label on a record card; the doctor's screen is English only and reads as it always did. */
export function recordLabel(audience: Audience, locale: Locale, key: CopyKey): string {
  return (audience === "doctor" && DOCTOR_RECORD_WORDS[key]) || APP_COPY[key][locale];
}

/** The wording for a stored notification kind. An unknown kind must not take the whole page down. */
export function noticeKey(kind: string): CopyKey {
  const key = `notice_${kind}`;
  return key in APP_COPY ? (key as CopyKey) : "notice_other";
}

/** Messages for the refusals only doctors and admins can meet. */
const STAFF_ERRORS: Record<string, string> = {
  duplicate_registration_number: "That registration number is already in use.",
  invalid_experience: "Enter years of experience between 0 and 70.",
  invalid_specialty: "Choose a specialty.",
  reason_required: "Give a reason for each line you changed.",
  report_changed:
    "The report changed while you were reading it. Check it again, then save.",
  invalid_city: "Enter the city.",
  invalid_qualifications: "Enter the qualifications.",
  invalid_registration_number: "Enter the registration number.",
  invalid_languages: "Enter the languages spoken.",
  invalid_time: "Choose a date and time.",
  invalid_duration: "A slot lasts 10 to 120 minutes.",
  invalid_count: "Add 1 to 16 slots at a time.",
  slot_overlap: "That overlaps a time you already opened.",
  slot_booked: "A patient has booked that time.",
  too_many_documents: "No more documents can be added.",
  verified_field_locked: "Verified details cannot be changed. Contact the administrator.",
  documents_required: "The doctor has not uploaded a document yet.",
  doctor_changed: "This doctor changed since you opened the page. Check again.",
  invalid_decision: "That decision does not fit this doctor's standing. Check again.",
  invalid_note: "Write the consultation notes (up to the length limit).",
  invalid_prescription: "Every medicine needs a name, dose, frequency and duration.",
  not_over_yet: "The visit time has not ended yet.",
  too_early_for_notes: "Notes can be written from ten minutes before the visit.",
  no_report: "This visit has no symptom report.",
  no_questions: "Keep at least one question, or use the standard questions.",
  too_many_questions: "A list has at most five questions.",
  unknown_question:
    "One of these questions is not offered any more. Load the page again.",
  question_language_missing: "Write the question in all four languages.",
  question_too_long: "A question has at most 200 characters.",
  question_line_break: "Write the question on one line.",
  question_wrong_letters:
    "Write Urdu and Pashto in their own letters, and English and Roman Urdu in English letters.",
  question_twice: "Two of the questions are the same.",
  question_names_illness:
    "A question must not name an illness or a medicine. Ask what the patient feels, does or takes.",
  no_translations_left:
    "No translations are left for today. Type the other languages yourself.",
};

const ALIASES: Record<string, CopyKey> = {
  description_too_long: "err_too_long",
  answer_too_long: "err_too_long",
  draft_conflict: "err_stale_question",
  not_in_progress: "err_stale_question",
  invalid_audio: "err_transcribe_failed",
  not_ready: "err_not_found",
  slot_not_found: "err_not_found",
  wrong_doctor: "err_not_found",
  bad_origin: "err_forbidden",
};

export function errorText(locale: Locale, code: string): string {
  if (locale === "en" && STAFF_ERRORS[code]) return STAFF_ERRORS[code];
  const key = ALIASES[code] ?? `err_${code}`;
  return (
    (APP_COPY as Record<string, Copy>)[key]?.[locale] ?? APP_COPY.err_server_error[locale]
  );
}

export const LANGUAGE_NAMES: Record<Locale, string> = {
  en: "English",
  ur: "اردو",
  roman_ur: "Roman Urdu",
  ps: "پښتو",
};

export interface Specialty {
  /** Stored on the doctor's profile. */
  value: string;
  label: Copy;
  short: Copy;
  /** Circle behind the picture. */
  tint: string;
  image: string;
}

function specialty(
  value: string,
  image: string,
  tint: string,
  label: Copy,
  short: string,
): Specialty {
  // Urdu and Pashto names are already short; only English needs a second form.
  return {
    value,
    image: `/img/spec-${image}.webp`,
    tint,
    label,
    short: { ...label, en: short },
  };
}

export const SPECIALTIES: readonly Specialty[] = [
  specialty(
    "General Physician",
    "general",
    "#e4f8f4",
    c("General Physician", "جنرل فزیشن", "General physician", "عمومي ډاکټر"),
    "General care",
  ),
  specialty(
    "Dermatologist",
    "dermatology",
    "#fff0e9",
    c("Dermatologist", "ماہر جلد", "Jild ke mahir", "د پوستکي ډاکټر"),
    "Skin care",
  ),
  specialty(
    "Gynecologist",
    "gynecology",
    "#fce9f1",
    c("Gynecologist", "ماہر امراض نسواں", "Gynecologist", "د ښځو ډاکټر"),
    "Women’s health",
  ),
  specialty(
    "Pediatrician",
    "pediatrics",
    "#fff4dd",
    c("Pediatrician", "ماہر اطفال", "Bachon ke doctor", "د ماشومانو ډاکټر"),
    "Child care",
  ),
  specialty(
    "Cardiologist",
    "cardiology",
    "#ffecec",
    c("Cardiologist", "ماہر امراض قلب", "Dil ke mahir", "د زړه ډاکټر"),
    "Heart care",
  ),
  specialty(
    "Dentist",
    "dentistry",
    "#e4f2ff",
    c("Dentist", "دندان ساز", "Daanton ke doctor", "د غاښونو ډاکټر"),
    "Dental care",
  ),
  specialty(
    "Neurologist",
    "neurology",
    "#f2eaff",
    c("Neurologist", "ماہر اعصاب", "Aasaab ke mahir", "د اعصابو ډاکټر"),
    "Neurology",
  ),
  specialty(
    "Gastroenterologist",
    "gastroenterology",
    "#ffefe6",
    c("Gastroenterologist", "ماہر معدہ", "Maiday ke mahir", "د معدې ډاکټر"),
    "Digestion",
  ),
];

export function specialtyLabel(value: string, locale: Locale): string {
  return SPECIALTIES.find((entry) => entry.value === value)?.label[locale] ?? value;
}

export const CITIES = [
  "Peshawar",
  "Lahore",
  "Karachi",
  "Islamabad",
  "Multan",
  "Faisalabad",
];
