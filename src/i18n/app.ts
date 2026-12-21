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
    "HealthFlow is not an emergency service.",
    "HealthFlow ہنگامی سروس نہیں ہے۔",
    "HealthFlow emergency service nahi hai.",
    "HealthFlow بیړنی خدمت نه دی.",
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
    "AI symptom intake",
    "اے آئی سے علامات کا خلاصہ",
    "AI se alamaat ka khulasa",
    "د نښو لنډیز",
  ),
  serviceIntakeLead: c(
    "Prepare a report for your doctor",
    "ڈاکٹر کے لیے رپورٹ بنائیں",
    "Doctor ke liye report banayein",
    "د ډاکټر لپاره راپور جوړ کړئ",
  ),
  serviceIntakeAction: c("Start intake", "شروع کریں", "Shuru karein", "پیل کړئ"),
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
    "Browse by specialty",
    "شعبے کے لحاظ سے تلاش کریں",
    "Shobay ke hisaab se dhoondein",
    "د څانګې له مخې لټون",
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
  allSpecialties: c("All specialties", "تمام شعبے", "Tamam shobay", "ټولې څانګې"),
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
  qualifications: c("Qualifications", "تعلیمی قابلیت", "Taleemi qabliyat", "زده کړې"),
  experience: c("Experience", "تجربہ", "Tajurba", "تجربه"),
  languagesSpoken: c("Languages", "زبانیں", "Zabanein", "ژبې"),
  registrationNumber: c(
    "Registration number",
    "رجسٹریشن نمبر",
    "Registration number",
    "د راجسټریشن شمېره",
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
  attachReport: c(
    "Attach my submitted symptom report",
    "میری جمع کرائی گئی رپورٹ ساتھ لگائیں",
    "Meri jama karayi hui report saath lagayein",
    "زما لیږل شوی راپور ورسره ونښلوئ",
  ),
  prepareReportFirst: c(
    "Prepare a symptom report first",
    "پہلے علامات کی رپورٹ بنائیں",
    "Pehle alamaat ki report banayein",
    "لومړی د نښو راپور جوړ کړئ",
  ),
  booked: c(
    "Your visit is booked.",
    "آپ کا وقت بک ہو گیا ہے۔",
    "Aap ka waqt book ho gaya hai.",
    "ستاسو وخت ونیول شو.",
  ),
  signInToBook: c(
    "Sign in to book",
    "بک کرنے کے لیے سائن ان کریں",
    "Book karne ke liye sign in karein",
    "د وخت نیولو لپاره ننوځئ",
  ),

  // Intake
  intakeTitle: c("Symptom intake", "علامات کا اندراج", "Alamaat ka indraj", "د نښو ثبت"),
  intakeLead: c(
    "Tell us what is wrong in your own words. You can check and change everything before it is sent. This does not diagnose or suggest medicines.",
    "اپنے الفاظ میں بتائیں کہ کیا مسئلہ ہے۔ بھیجنے سے پہلے آپ سب کچھ دیکھ اور بدل سکتے ہیں۔ یہ تشخیص یا دوا تجویز نہیں کرتا۔",
    "Apne alfaz mein batayein ke kya masla hai. Bhejne se pehle aap sab kuch dekh aur badal sakte hain. Ye diagnosis ya dawa tajweez nahi karta.",
    "په خپلو ټکو کې ووایاست چې څه ستونزه ده. له لیږلو مخکې هر څه کتلی او بدلولی شئ. دا تشخیص یا درمل نه وړاندیزوي.",
  ),
  ownWords: c(
    "In your own words",
    "آپ کے اپنے الفاظ",
    "Aap ke apne alfaz",
    "ستاسو په خپلو ټکو",
  ),
  keyExcerpts: c("Key excerpts", "اہم اقتباسات", "Aham iqtibasat", "مهمې برخې"),
  expandedSummary: c(
    "Expanded summary",
    "تفصیلی خلاصہ",
    "Tafseeli khulasa",
    "تفصیلي لنډیز",
  ),
  describePlaceholder: c(
    "Example: I have had a headache for two days. I take no medicines.",
    "مثال: مجھے دو دن سے سر درد ہے۔ میں کوئی دوا نہیں لیتا۔",
    "Misaal: mujhe do din se sar dard hai. Main koi dawa nahi leta.",
    "بېلګه: له دوو ورځو راهیسې مې سر درد کوي. هېڅ درمل نه کاروم.",
  ),
  dictate: c("Dictate", "بول کر لکھوائیں", "Bol kar likhwayein", "په غږ ولیکئ"),
  stopRecording: c("Stop recording", "ریکارڈنگ روکیں", "Recording rokein", "ثبت ودروئ"),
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
    "I agree that HealthFlow may use AI to organise what I write or say into a report, and may share that report with the doctor I book. I can withdraw this in my profile.",
    "میں متفق ہوں کہ HealthFlow میری لکھی یا کہی ہوئی بات کو اے آئی کی مدد سے رپورٹ میں ترتیب دے اور وہ رپورٹ میرے منتخب کردہ ڈاکٹر کو دکھائے۔ میں اپنے پروفائل سے یہ رضامندی واپس لے سکتا ہوں۔",
    "Main razi hoon ke HealthFlow meri likhi ya kahi baat ko AI ki madad se report mein tarteeb de aur wo report mere chune hue doctor ko dikhaye. Main apne profile se ye razamandi wapas le sakta hoon.",
    "زه منم چې HealthFlow زما لیکلې یا ویلې خبرې د AI په مرسته په راپور کې ترتیب کړي او هغه راپور زما ټاکلي ډاکټر ته وښيي. زه دا رضایت له خپل پروفایل څخه بېرته اخیستلی شم.",
  ),
  continue: c("Continue", "آگے بڑھیں", "Aage barhein", "دوام ورکړئ"),
  working: c(
    "Please wait…",
    "براہِ کرم انتظار کریں…",
    "Baraye meharbani intezar karein…",
    "مهرباني وکړئ انتظار وکړئ…",
  ),
  nothingPickedYet: c(
    "Nothing picked out yet.",
    "ابھی کچھ منتخب نہیں ہوا۔",
    "Abhi kuch muntakhib nahi hua.",
    "تر اوسه څه نه دي ټاکل شوي.",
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
    "Review extracted details",
    "نکالی گئی تفصیل دیکھیں",
    "Nikali gayi tafseel dekhein",
    "ایستل شوي معلومات وګورئ",
  ),
  summaryWaiting: c(
    "Your summary appears here when the questions are done.",
    "سوالات مکمل ہونے پر خلاصہ یہاں نظر آئے گا۔",
    "Sawalat mukammal hone par khulasa yahan nazar aayega.",
    "له پوښتنو وروسته به لنډیز دلته ښکاره شي.",
  ),
  startAgain: c("Start again", "دوبارہ شروع کریں", "Dobara shuru karein", "بیا پیل کړئ"),

  // Report
  reportTitle: c(
    "Your symptom report",
    "آپ کی علامات کی رپورٹ",
    "Aap ki alamaat ki report",
    "ستاسو د نښو راپور",
  ),
  reportLead: c(
    "Check each line. Correct anything that is wrong, then submit. Your doctor sees your latest version.",
    "ہر سطر دیکھیں۔ غلطی درست کریں، پھر جمع کرائیں۔ ڈاکٹر آپ کا تازہ ترین نسخہ دیکھے گا۔",
    "Har line dekhein. Ghalti durust karein, phir submit karein. Doctor aap ka taaza version dekhega.",
    "هره کرښه وګورئ. غلطي سمه کړئ، بیا یې ولیږئ. ډاکټر به ستاسو وروستۍ بڼه وویني.",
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
  whatYouSaid: c("What you said", "آپ نے جو کہا", "Aap ne jo kaha", "تاسو چې څه وویل"),
  submitReport: c(
    "Submit report",
    "رپورٹ جمع کرائیں",
    "Report submit karein",
    "راپور ولیږئ",
  ),
  saveChanges: c(
    "Save changes",
    "تبدیلیاں محفوظ کریں",
    "Tabdeeliyan mehfooz karein",
    "بدلونونه خوندي کړئ",
  ),
  submitted: c(
    "Your report was submitted.",
    "آپ کی رپورٹ جمع ہو گئی ہے۔",
    "Aap ki report jama ho gayi hai.",
    "ستاسو راپور ولیږل شو.",
  ),
  findDoctorWithReport: c(
    "Book a doctor with this report",
    "اس رپورٹ کے ساتھ ڈاکٹر بک کریں",
    "Is report ke saath doctor book karein",
    "په دې راپور ډاکټر ونیسئ",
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
  viewReport: c("View report", "رپورٹ دیکھیں", "Report dekhein", "راپور وګورئ"),
  reschedule: c("Reschedule", "وقت بدلیں", "Waqt badlein", "وخت بدل کړئ"),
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
    "Not yet reviewed by doctor",
    "ڈاکٹر نے ابھی نہیں دیکھا",
    "Doctor ne abhi nahi dekha",
    "ډاکټر لا نه دی کتلی",
  ),
  reviewed: c(
    "Reviewed by doctor",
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
  leaveCall: c("Leave call", "کال چھوڑیں", "Call chhorein", "کال پرېږدئ"),
  noMedia: c(
    "Camera or microphone access was refused.",
    "کیمرے یا مائیکروفون کی اجازت نہیں ملی۔",
    "Camera ya microphone ki ijazat nahi mili.",
    "کمرې یا مایکروفون ته اجازه ورنه کړل شوه.",
  ),

  // Records
  recordsLead: c(
    "Completed visits, with their report, notes and prescription.",
    "مکمل شدہ اپائنٹمنٹس، ان کی رپورٹ، نوٹس اور نسخہ۔",
    "Mukammal appointments, un ki report, notes aur nuskha.",
    "بشپړې لیدنې، له راپور، یادښتونو او نسخې سره.",
  ),
  noRecords: c(
    "Nothing here yet. Records appear after a completed visit.",
    "ابھی کچھ نہیں۔ مکمل اپائنٹمنٹ کے بعد ریکارڈ یہاں آئے گا۔",
    "Abhi kuch nahi. Mukammal appointment ke baad record yahan aayega.",
    "تر اوسه هېڅ نشته. له بشپړې لیدنې وروسته ریکارډ دلته راځي.",
  ),
  doctorNotes: c(
    "Doctor's notes",
    "ڈاکٹر کے نوٹس",
    "Doctor ke notes",
    "د ډاکټر یادښتونه",
  ),
  assessment: c(
    "Doctor's assessment",
    "ڈاکٹر کا جائزہ",
    "Doctor ka jaiza",
    "د ډاکټر ارزونه",
  ),
  followUp: c("Follow-up", "اگلی ہدایات", "Agli hidayaat", "وروستۍ لارښوونې"),
  prescription: c("Prescription", "نسخہ", "Nuskha", "نسخه"),
  medicine: c("Medicine", "دوا", "Dawa", "درمل"),
  dose: c("Dose", "مقدار", "Miqdar", "اندازه"),
  frequency: c("Frequency", "کتنی بار", "Kitni baar", "څو ځله"),
  duration: c("Duration", "مدت", "Muddat", "موده"),
  instructions: c("Instructions", "ہدایات", "Hidayaat", "لارښوونې"),
  patient: c("Patient", "مریض", "Mareez", "ناروغ"),
  doctor: c("Doctor", "ڈاکٹر", "Doctor", "ډاکټر"),
  date: c("Date", "تاریخ", "Tareekh", "نېټه"),
  print: c("Print", "پرنٹ کریں", "Print karein", "چاپ کړئ"),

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
    "AI processing consent",
    "اے آئی استعمال کی رضامندی",
    "AI istemal ki razamandi",
    "د AI د کارولو رضایت",
  ),
  consentGiven: c(
    "You have given consent.",
    "آپ رضامندی دے چکے ہیں۔",
    "Aap razamandi de chuke hain.",
    "تاسو رضایت ورکړی دی.",
  ),
  consentNotGiven: c(
    "You have not given consent.",
    "آپ نے رضامندی نہیں دی۔",
    "Aap ne razamandi nahi di.",
    "تاسو رضایت نه دی ورکړی.",
  ),
  withdrawConsent: c(
    "Withdraw consent",
    "رضامندی واپس لیں",
    "Razamandi wapas lein",
    "رضایت بېرته واخلئ",
  ),

  // Notifications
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
  notice_appointment_rescheduled: c(
    "A visit was moved to a new time.",
    "اپائنٹمنٹ کا وقت بدل گیا۔",
    "Appointment ka waqt badal gaya.",
    "د لیدنې وخت بدل شو.",
  ),
  notice_prescription_issued: c(
    "A prescription is ready in your health records.",
    "نسخہ آپ کے طبی ریکارڈ میں موجود ہے۔",
    "Nuskha aap ke tibbi record mein maujood hai.",
    "نسخه ستاسو په روغتیايي ریکارډ کې شته.",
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
    "The details do not match an account.",
    "تفصیل کسی اکاؤنٹ سے نہیں ملتی۔",
    "Tafseel kisi account se nahi milti.",
    "معلومات له هېڅ حساب سره سمون نه خوري.",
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
    "Your consent is needed first.",
    "پہلے آپ کی رضامندی ضروری ہے۔",
    "Pehle aap ki razamandi zaroori hai.",
    "لومړی ستاسو رضایت اړین دی.",
  ),
  err_rate_limited: c(
    "Too many attempts. Wait a minute and try again.",
    "بہت زیادہ کوششیں۔ ایک منٹ بعد دوبارہ کریں۔",
    "Bohat zyada koshishein. Aik minute baad dobara karein.",
    "ډېرې هڅې. یوه دقیقه وروسته بیا هڅه وکړئ.",
  ),
  err_empty_description: c(
    "Write or dictate what is wrong.",
    "لکھیں یا بول کر بتائیں کہ کیا مسئلہ ہے۔",
    "Likhein ya bol kar batayein ke kya masla hai.",
    "ولیکئ یا ووایاست چې څه ستونزه ده.",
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
  err_already_reviewed: c(
    "The doctor has reviewed this report, so it can no longer be changed.",
    "ڈاکٹر رپورٹ دیکھ چکا ہے، اب تبدیلی نہیں ہو سکتی۔",
    "Doctor report dekh chuka hai, ab tabdeeli nahi ho sakti.",
    "ډاکټر راپور کتلی، اوس نه بدلېږي.",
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
    "That report is already attached to another visit.",
    "یہ رپورٹ دوسری اپائنٹمنٹ سے جڑی ہے۔",
    "Ye report doosri appointment se juri hai.",
    "دا راپور له بلې لیدنې سره تړلی دی.",
  ),
  err_report_not_submitted: c(
    "Submit the report before attaching it.",
    "لگانے سے پہلے رپورٹ جمع کرائیں۔",
    "Lagane se pehle report submit karein.",
    "له نښلولو مخکې راپور ولیږئ.",
  ),
  err_not_confirmed: c(
    "This visit is no longer open for that.",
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
} satisfies Record<string, Copy>;

export type CopyKey = keyof typeof APP_COPY;

export function translator(locale: Locale) {
  return (key: CopyKey): string => APP_COPY[key][locale];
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
  invalid_city: "Enter the city.",
  invalid_qualifications: "Enter the qualifications.",
  invalid_registration_number: "Enter the registration number.",
  invalid_languages: "Enter the languages spoken.",
  invalid_time: "Choose a date and time.",
  invalid_duration: "A slot lasts 10 to 120 minutes.",
  invalid_count: "Add 1 to 16 slots at a time.",
  slot_overlap: "That overlaps a time you already opened.",
  slot_booked: "A patient has booked that time.",
  invalid_document: "Upload a PDF, JPG or PNG file.",
  document_too_large: "The file must be 3 MB or smaller.",
  too_many_documents: "No more documents can be added.",
  verified_field_locked: "Verified details cannot be changed. Contact the administrator.",
  documents_required: "The doctor has not uploaded a document yet.",
  invalid_note: "Write the consultation notes (up to the length limit).",
  invalid_prescription: "Every medicine needs a name, dose, frequency and duration.",
  not_over_yet: "The visit time has not ended yet.",
  no_report: "This visit has no symptom report.",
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
