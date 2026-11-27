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
  agreeStart: string;
  agreeSpeak: string;
  consentDetails: string;
  tapToAnswer: string;
  stop: string;
  stopBody: string;
  stopYes: string;
  stopNo: string;
  inviteMessage: string;
  callClinic: string;
  deliveredTitle: string;
  deliveredBody: string;
  escalatedBody: string;
  questionOf: string;
  speak: string;
  listening: string;
  stopListening: string;
  typeInstead: string;
  answerOther: string;
  typePlaceholder: string;
  send: string;
  skip: string;
  /** Re-open the previous question to answer it again (also undoes a skip). */
  back: string;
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
  emergencyLabel: string;
  urgentLabel: string;
  entryTitle: string;
  entryBody: string;
  entryCodeLabel: string;
  entryCodePlaceholder: string;
  entryOpen: string;
  entryBadCode: string;
  errorGeneric: string;
  retryHint: string;
  sendingNext: string;
  errorRate: string;
  errorEmpty: string;
  footer: string;
  privacyNote: string;
  progress: string;
  voiceUnavailable: string;
  voiceTranscribing: string;
  voiceTranscribeFailed: string;
  voiceDetected: string;
  langEng: string;
  langUrd: string;
  langPus: string;
  demoNote: string;
  introSteps: { title: string; body: string }[];
  introNext: string;
  introSkip: string;
  introDone: string;
  introOpen: string;
  authLoginTitle: string;
  authSignupTitle: string;
  authVerifyTitle: string;
  authNameLabel: string;
  authEmailLabel: string;
  authPasswordLabel: string;
  authPasswordHint: string;
  authShowPassword: string;
  authHidePassword: string;
  authSignInLabel: string;
  authSignUpLabel: string;
  authVerifyLabel: string;
  authResendLabel: string;
  authResendSent: string;
  authHaveAccount: string;
  authNeedAccount: string;
  authCodeSent: string;
  authVerified: string;
  errNameRequired: string;
  errWeakPassword: string;
  errEmailTaken: string;
  errInvalidCredentials: string;
  errNotVerified: string;
  errInvalidCode: string;
  errNetwork: string;
  dashTitle: string;
  dashSubtitle: string;
  dashSignOut: string;
  dirTitle: string;
  dirEmpty: string;
  bookTitle: string;
  bookDoctorLabel: string;
  bookTimeLabel: string;
  bookSubmitLabel: string;
  bookSuccess: string;
  apptsTitle: string;
  apptsEmpty: string;
  errDoctorUnavailable: string;
  errInvalidTime: string;
  draftStartLabel: string;
  draftContinueLabel: string;
  draftReadyLabel: string;
  draftClosedLabel: string;
  draftTypeLabel: string;
  payLabel: string;
  payContinueLabel: string;
  paidLabel: string;
  payCheckoutTitle: string;
  payFeeLabel: string;
  payDemoNote: string;
  errAppointmentNotFound: string;
  errDraftFinished: string;
  backToDashboard: string;
  errDraftNotReady: string;
  errAlreadyPaid: string;
  errPaymentNotFound: string;
  errPaymentFailed: string;
  meetJoinLabel: string;
  meetPendingNote: string;
  meetWaitTitle: string;
  meetOpenTitle: string;
  meetOpenNote: string;
  stepsLabel: string;
  stepBooked: string;
  stepInterview: string;
  stepPayment: string;
  stepMeeting: string;
  stepStateDone: string;
  stepStateCurrent: string;
  stepStateUnavailable: string;
  repBackLabel: string;
  repTitle: string;
  repViewLabel: string;
  repItemCount: string;
  repVerified: string;
  repUnverified: string;
  repNotProvided: string;
  repMissingNote: string;
  repTranscriptLabel: string;
  repTranscriptEmpty: string;
  repRedFlagNote: string;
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
  agreeStart: "I agree — start",
  agreeSpeak: "I agree — speak my answers",
  consentDetails: "More about privacy",
  tapToAnswer: "Tap to answer",
  stop: "Stop the interview",
  stopYes: "Yes, stop",
  stopNo: "No, go back",
  callClinic: "Call the clinic",
  inviteMessage:
    "Hello. {clinic} would like you to answer a few simple questions before your visit. Please open this link and follow the steps: {link}",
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
  answerOther: "Something else? Type it",
  typePlaceholder: "Type your answer here",
  send: "Send answer",
  skip: "Skip this question",
  back: "Go back",
  readAloud: "Read questions aloud",
  mute: "Mute",
  transcript: "Your words",
  youSaid: "You said",
  completedTitle: "Thank you — you are all done",
  completedBody:
    "Your answers have been sent to {doctor} at {clinic}. Please keep your appointment. If your symptoms get worse, seek care sooner.",
  closedTitle: "This interview is already finished",
  closedBody:
    "Your report has been sent to your doctor. Contact the clinic if you need to change anything.",
  expiredTitle: "This link has expired",
  expiredBody: "Ask the clinic to send you a new interview link.",
  invalidTitle: "This link is not valid",
  invalidBody: "Check that you used the full link from the clinic.",
  emergencyCall: "If this is an emergency, call now:",
  emergencyLabel: "Emergency",
  urgentLabel: "Urgent",
  entryTitle: "Open your interview",
  entryBody:
    "Your clinic sent you a link. Paste it here to start or continue. You do not need an account or a password.",
  entryCodeLabel: "Link from your clinic",
  entryCodePlaceholder: "Paste the link here",
  entryOpen: "Open my interview",
  entryBadCode:
    "This does not look like your clinic's link. Please check it and try again.",
  errorGeneric: "Something went wrong. Please try again.",
  retryHint:
    "I could not record that for this question. Please say it another way, or skip it.",
  sendingNext: "Got it. Getting your next question…",
  errorRate: "Too many attempts. Please wait a minute and try again.",
  errorEmpty: "Please write or say something before sending.",
  footer: "Guiding Patients. Supporting Doctors.",
  privacyNote: "Your answers are private to your clinic.",
  progress: "{answered} of {total} answered",
  voiceUnavailable: "Voice is unavailable. You can type your answer.",
  voiceTranscribing: "Transcribing your recording…",
  voiceTranscribeFailed:
    "Could not transcribe your recording. Try again, or type your answer.",
  voiceDetected: "Detected: {language}",
  langEng: "English",
  langUrd: "Urdu",
  langPus: "Pashto",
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
  authLoginTitle: "Sign in to your account",
  authSignupTitle: "Create your account",
  authVerifyTitle: "Check your e-mail",
  authNameLabel: "Your name",
  authEmailLabel: "E-mail",
  authPasswordLabel: "Password",
  authPasswordHint: "At least 12 characters.",
  authShowPassword: "Show password",
  authHidePassword: "Hide password",
  authSignInLabel: "Sign in",
  authSignUpLabel: "Create account",
  authVerifyLabel: "Verify e-mail",
  authResendLabel: "Send a new code",
  authResendSent: "A new code is on its way.",
  authHaveAccount: "Already have an account? Sign in",
  authNeedAccount: "No account yet? Create one",
  authCodeSent: "We sent a six-digit code to {email}. Enter it below to continue.",
  authVerified: "Your e-mail is verified. Sign in to continue.",
  errNameRequired: "Please enter your name.",
  errWeakPassword: "Password must be at least 12 characters.",
  errEmailTaken: "An account with that e-mail already exists. Sign in instead.",
  errInvalidCredentials: "Those details do not match an account.",
  errNotVerified: "Verify your e-mail address first. Check your inbox for the code.",
  errInvalidCode: "That code is not valid or has expired.",
  errNetwork: "Could not reach the server. Try again.",
  dashTitle: "Welcome, {name}",
  dashSubtitle: "Your appointments and reports will appear here.",
  dashSignOut: "Sign out",
  dirTitle: "Doctors",
  dirEmpty: "No doctors are available right now.",
  bookTitle: "Book an appointment",
  bookDoctorLabel: "Doctor",
  bookTimeLabel: "Date and time",
  bookSubmitLabel: "Book",
  bookSuccess: "Your appointment with {doctor} is booked for {time}.",
  apptsTitle: "Your appointments",
  apptsEmpty: "You have no appointments yet.",
  errDoctorUnavailable: "That doctor is not available. Pick one from the list.",
  errInvalidTime: "Choose a date and time in the future.",
  draftStartLabel: "Start the draft",
  draftContinueLabel: "Continue the draft",
  draftReadyLabel: "Draft ready",
  draftClosedLabel: "Interview finished",
  draftTypeLabel: "Interview type",
  payLabel: "Pay",
  payContinueLabel: "Continue payment",
  paidLabel: "Paid",
  payCheckoutTitle: "Confirm your payment",
  payFeeLabel: "Consultation fee",
  payDemoNote: "Demo payment — no real money changes hands.",
  errAppointmentNotFound: "That appointment is no longer available.",
  errDraftFinished: "This draft is already finished.",
  backToDashboard: "Back to your dashboard",
  errDraftNotReady: "Finish the interview first.",
  errAlreadyPaid: "This appointment is already paid for.",
  errPaymentNotFound: "That payment could not be found.",
  errPaymentFailed: "The payment did not go through. Try again.",
  meetJoinLabel: "Join meeting",
  meetPendingNote: "Your doctor will open the meeting here when it is time.",
  meetWaitTitle: "Waiting for your doctor",
  meetOpenTitle: "Your doctor has opened the meeting",
  meetOpenNote: "Join opens the meeting in a new tab.",
  stepsLabel: "Appointment progress",
  stepBooked: "Booked",
  stepInterview: "Interview",
  stepPayment: "Payment",
  stepMeeting: "Meeting",
  stepStateDone: "done",
  stepStateCurrent: "current step",
  stepStateUnavailable: "not available",
  repBackLabel: "← Appointments",
  repTitle: "Pre-consultation report",
  repViewLabel: "View report",
  repItemCount: "Reported history · {count} items",
  repVerified: "{count} verified",
  repUnverified: "{count} unverified",
  repNotProvided: "{count} not provided",
  repMissingNote:
    "These questions were not answered. They were not inferred or filled in.",
  repTranscriptLabel: "Transcript ({count} patient turns)",
  repTranscriptEmpty: "No transcript retained.",
  repRedFlagNote:
    "During this interview you were asked to seek emergency or urgent care.",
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
  consentCheckbox:
    "Main samajh gaya/gayi hoon, aur apni report doctor ke sath share karne par razi hoon.",
  start: "Interview shuru karein",
  startSpeaking: "Awaz se baat karein",
  agreeStart: "Main manzoor karta hoon — shuru karein",
  agreeSpeak: "Main manzoor karta hoon — awaz se jawab doon ga",
  consentDetails: "Privacy ke baare mein mazeed",
  tapToAnswer: "Jawab dene ke liye tap karein",
  stop: "Interview rok dein",
  stopYes: "Haan, rok dein",
  stopNo: "Nahin, wapas jayen",
  callClinic: "Clinic ko call karein",
  inviteMessage:
    "Assalam o alaikum. {clinic} aap se mulaqat se pehle chand aasan sawal poochna chahta hai. Barae meherbani ye link kholein aur hidayat par amal karein: {link}",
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
  answerOther: "Kuch aur? Likh kar batayen",
  typePlaceholder: "Apna jawab yahan likhein",
  send: "Jawab bhejein",
  skip: "Ye sawal skip karein",
  back: "Wapas jayen",
  readAloud: "Sawal bol kar sunayen",
  mute: "Awaz band karein",
  transcript: "Aap ke alfaz",
  youSaid: "Aap ne kaha",
  completedTitle: "Shukriya — aap ka kaam mukammal ho gaya",
  completedBody:
    "Aap ke jawabat {clinic} mein {doctor} ko bhej diye gaye hain. Apni appointment par zaroor aayen. Agar takleef barh jaye to jald ilaj lein.",
  closedTitle: "Ye interview mukammal ho chuka hai",
  closedBody:
    "Aap ki report doctor ko bhej di gayi hai. Kuch tabdeel karna ho to clinic se rabta karein.",
  expiredTitle: "Ye link ki muddat khatam ho gayi hai",
  expiredBody: "Clinic se naya interview link mangwayen.",
  invalidTitle: "Ye link durust nahi hai",
  invalidBody: "Check karein ke aap ne clinic ka poora link khola hai.",
  emergencyCall: "Agar emergency hai to abhi call karein:",
  emergencyLabel: "Emergency",
  urgentLabel: "Zaroori",
  entryTitle: "Apna interview kholein",
  entryBody:
    "Clinic ne aap ko ek link bheja hai. Shuru karne ya jaari rakhne ke liye woh yahan paste karein. Account ya password ki zaroorat nahi.",
  entryCodeLabel: "Clinic ka bheja hua link",
  entryCodePlaceholder: "Link yahan paste karein",
  entryOpen: "Mera interview kholein",
  entryBadCode: "Ye clinic ka link nahi lagta. Barae meherbani dobara check karein.",
  errorGeneric: "Kuch ghalat hua. Baraye meharbani dobara koshish karein.",
  retryHint:
    "Is sawal ke liye main yeh record nahi kar saka. Baraye meharbani doosre alfaaz mein batayein, ya skip karein.",
  sendingNext: "Theek hai. Aap ka agla sawal la raha hoon…",
  errorRate: "Bohat zyada koshishein. Ek minute baad dobara koshish karein.",
  errorEmpty: "Bhejne se pehle kuch likhein ya bolein.",
  footer: "Mareezon ki rehnumai. Doctoron ki madad.",
  privacyNote: "Aap ke jawabat sirf aap ke clinic ke liye hain.",
  progress: "{total} mein se {answered} jawab mil gaye",
  voiceUnavailable: "Awaz available nahi. Aap likh kar jawab de sakte hain.",
  voiceTranscribing: "Aap ki recording transcribe ho rahi hai…",
  voiceTranscribeFailed:
    "Recording transcribe nahi ho saki. Dobara koshish karein, ya likh kar jawab dein.",
  voiceDetected: "Pehchana gaya: {language}",
  langEng: "English",
  langUrd: "Urdu",
  langPus: "Pashto",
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
  authLoginTitle: "Apne account mein sign in karein",
  authSignupTitle: "Apna account banayein",
  authVerifyTitle: "Apna e-mail check karein",
  authNameLabel: "Aap ka naam",
  authEmailLabel: "E-mail",
  authPasswordLabel: "Password",
  authPasswordHint: "Kam az kam 12 characters.",
  authShowPassword: "Password dikhayein",
  authHidePassword: "Password chupayein",
  authSignInLabel: "Sign in",
  authSignUpLabel: "Account banayein",
  authVerifyLabel: "E-mail verify karein",
  authResendLabel: "Naya code bhejein",
  authResendSent: "Naya code bheja ja raha hai.",
  authHaveAccount: "Pehle se account hai? Sign in karein",
  authNeedAccount: "Abhi account nahi? Banayein",
  authCodeSent:
    "Hum ne {email} par chhe digit ka code bheja hai. Aage barhne ke liye neeche likhein.",
  authVerified: "Aap ka e-mail verify ho gaya hai. Aage barhne ke liye sign in karein.",
  errNameRequired: "Baraye meharbani apna naam likhein.",
  errWeakPassword: "Password kam az kam 12 characters ka hona chahiye.",
  errEmailTaken: "Is e-mail ka account pehle se maujood hai. Sign in karein.",
  errInvalidCredentials: "Ye detail kisi account se match nahi karti.",
  errNotVerified:
    "Pehle apna e-mail verify karein. Code ke liye apna inbox check karein.",
  errInvalidCode: "Ye code durust nahi hai ya us ki muddat khatam ho chuki hai.",
  errNetwork: "Server se rabta nahi ho saka. Dobara koshish karein.",
  dashTitle: "Khush amdeed, {name}",
  dashSubtitle: "Aap ki appointments aur reports yahan nazar aayengi.",
  dashSignOut: "Sign out karein",
  dirTitle: "Doctors",
  dirEmpty: "Filhaal koi doctor dastiyab nahi hai.",
  bookTitle: "Appointment book karein",
  bookDoctorLabel: "Doctor",
  bookTimeLabel: "Tareekh aur waqt",
  bookSubmitLabel: "Book karein",
  bookSuccess: "Aap ki {doctor} ke sath {time} par appointment book ho gayi hai.",
  apptsTitle: "Aap ki appointments",
  apptsEmpty: "Abhi tak aap ki koi appointment nahi hai.",
  errDoctorUnavailable: "Wo doctor dastiyab nahi. List se koi chunein.",
  errInvalidTime: "Aage ka tareekh aur waqt chunein.",
  draftStartLabel: "Draft shuru karein",
  draftContinueLabel: "Draft jari rakhein",
  draftReadyLabel: "Draft tayyar hai",
  draftClosedLabel: "Interview mukammal ho gaya",
  draftTypeLabel: "Interview ki qism",
  payLabel: "Ada karein",
  payContinueLabel: "Payment jari rakhein",
  paidLabel: "Ada shuda",
  payCheckoutTitle: "Apni payment tasdeeq karein",
  payFeeLabel: "Consultation fee",
  payDemoNote: "Demo payment — koi asal paise nahi badaltay.",
  errAppointmentNotFound: "Ye appointment ab dastiyab nahi.",
  errDraftFinished: "Ye draft mukammal ho chuka hai.",
  backToDashboard: "Apne dashboard par wapas jayein",
  errDraftNotReady: "Pehle interview mukammal karein.",
  errAlreadyPaid: "Ye appointment pehle hi ada ho chuki hai.",
  errPaymentNotFound: "Ye payment nahi mili.",
  errPaymentFailed: "Payment nahi hui. Dobara koshish karein.",
  meetJoinLabel: "Meeting mein shamil hon",
  meetPendingNote: "Doctor waqt aane par meeting yahan khol denge.",
  meetWaitTitle: "Doctor ka intezar hai",
  meetOpenTitle: "Doctor ne meeting khol di hai",
  meetOpenNote: "Shamil hon dabane se meeting naye tab mein khulti hai.",
  stepsLabel: "Appointment ki pesh raft",
  stepBooked: "Book ho gayi",
  stepInterview: "Interview",
  stepPayment: "Adaigi",
  stepMeeting: "Meeting",
  stepStateDone: "mukammal",
  stepStateCurrent: "maujooda marhala",
  stepStateUnavailable: "dastiyab nahin",
  repBackLabel: "← اپائنٹمنٹس",
  repTitle: "Consultation se pehle ki report",
  repViewLabel: "Report dekhein",
  repItemCount: "Diye gaye jawabat · {count} tukray",
  repVerified: "{count} tasdeeq shuda",
  repUnverified: "{count} ghair tasdeeq shuda",
  repNotProvided: "{count} nahi diye gaye",
  repMissingNote: "Ye sawalat ke jawab nahi diye. Inhe khud se nahi joda gaya.",
  repTranscriptLabel: "Transcript ({count} patient ke jawabat)",
  repTranscriptEmpty: "Koi transcript nahi rakha gaya.",
  repRedFlagNote:
    "Is interview mein aap ko emergency ya fori care lene ko kaha gaya tha.",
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
  consentCheckbox:
    "میں سمجھ گیا/گئی ہوں، اور اپنی رپورٹ ڈاکٹر کے ساتھ شیئر کرنے پر راضی ہوں۔",
  start: "انٹرویو شروع کریں",
  startSpeaking: "آواز سے بات کریں",
  agreeStart: "میں متفق ہوں — شروع کریں",
  agreeSpeak: "میں متفق ہوں — آواز سے جواب دوں گا",
  consentDetails: "پرائیویسی کے بارے میں مزید",
  tapToAnswer: "جواب دینے کے لیے ٹیپ کریں",
  stop: "انٹرویو روکیں",
  stopYes: "ہاں، روک دیں",
  stopNo: "نہیں، واپس جائیں",
  callClinic: "کلینک کو کال کریں",
  inviteMessage:
    "السلام علیکم۔ {clinic} آپ کی ملاقات سے پہلے چند آسان سوال پوچھنا چاہتا ہے۔ براہ کرم یہ لنک کھولیں اور ہدایات پر عمل کریں: {link}",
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
  answerOther: "کچھ اور؟ لکھ کر بتائیں",
  typePlaceholder: "اپنا جواب یہاں لکھیں",
  send: "جواب بھیجیں",
  skip: "یہ سوال چھوڑ دیں",
  back: "واپس جائیں",
  readAloud: "سوالات بول کر سنائیں",
  mute: "آواز بند کریں",
  transcript: "آپ کے الفاظ",
  youSaid: "آپ نے کہا",
  completedTitle: "شکریہ — آپ کا کام مکمل ہو گیا",
  completedBody:
    "آپ کے جوابات {clinic} میں {doctor} کو بھیج دیے گئے ہیں۔ اپنی ملاقات پر ضرور آئیں۔ اگر تکلیف بڑھ جائے تو جلدی علاج لیں۔",
  closedTitle: "یہ انٹرویو مکمل ہو چکا ہے",
  closedBody:
    "آپ کی رپورٹ ڈاکٹر کو بھیج دی گئی ہے۔ کچھ تبدیل کرنا ہو تو کلینک سے رابطہ کریں۔",
  expiredTitle: "اس لنک کی مدت ختم ہو گئی ہے",
  expiredBody: "کلینک سے نیا انٹرویو لنک منگوائیں۔",
  invalidTitle: "یہ لنک درست نہیں ہے",
  invalidBody: "چیک کریں کہ آپ نے کلینک کا پورا لنک کھولا ہے۔",
  emergencyCall: "اگر ایمرجنسی ہے تو ابھی کال کریں:",
  emergencyLabel: "ایمرجنسی",
  urgentLabel: "فوری",
  entryTitle: "اپنا انٹرویو کھولیں",
  entryBody:
    "کلینک نے آپ کو ایک لنک بھیجا ہے۔ شروع کرنے یا جاری رکھنے کے لیے وہ یہاں پیسٹ کریں۔ اکاؤنٹ یا پاس ورڈ کی ضرورت نہیں۔",
  entryCodeLabel: "کلینک کا بھیجا ہوا لنک",
  entryCodePlaceholder: "لنک یہاں پیسٹ کریں",
  entryOpen: "میرا انٹرویو کھولیں",
  entryBadCode: "یہ کلینک کا لنک نہیں لگتا۔ براہ کرم دوبارہ چیک کریں۔",
  errorGeneric: "کچھ غلط ہوا۔ براہِ کرم دوبارہ کوشش کریں۔",
  retryHint:
    "اس سوال کے لیے میں یہ درج نہیں کر سکا۔ براہِ کرم دوسرے الفاظ میں بتائیں، یا چھوڑ دیں۔",
  sendingNext: "ٹھیک ہے۔ آپ کا اگلا سوال لا رہا ہوں…",
  errorRate: "بہت زیادہ کوششیں۔ ایک منٹ بعد دوبارہ کوشش کریں۔",
  errorEmpty: "بھیجنے سے پہلے کچھ لکھیں یا بولیں۔",
  footer: "مریضوں کی رہنمائی۔ ڈاکٹروں کی معاونت۔",
  privacyNote: "آپ کے جوابات صرف آپ کے کلینک کے لیے ہیں۔",
  progress: "{total} میں سے {answered} جواب مل گئے",
  voiceUnavailable: "آواز دستیاب نہیں۔ آپ لکھ کر جواب دے سکتے ہیں۔",
  voiceTranscribing: "آپ کی ریکارڈنگ ترجمہ ہو رہی ہے…",
  voiceTranscribeFailed:
    "ریکارڈنگ ترجمہ نہیں ہو سکی۔ دوبارہ کوشش کریں، یا لکھ کر جواب دیں۔",
  voiceDetected: "پہچانا گیا: {language}",
  langEng: "انگریزی",
  langUrd: "اردو",
  langPus: "پشتو",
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
  authLoginTitle: "اپنے اکاؤنٹ میں سائن ان کریں",
  authSignupTitle: "اپنا اکاؤنٹ بنائیں",
  authVerifyTitle: "اپنا ای میل چیک کریں",
  authNameLabel: "آپ کا نام",
  authEmailLabel: "ای میل",
  authPasswordLabel: "پاس ورڈ",
  authPasswordHint: "کم از کم 12 حروف۔",
  authShowPassword: "پاس ورڈ دکھائیں",
  authHidePassword: "پاس ورڈ چھپائیں",
  authSignInLabel: "سائن ان کریں",
  authSignUpLabel: "اکاؤنٹ بنائیں",
  authVerifyLabel: "ای میل تصدیق کریں",
  authResendLabel: "نیا کوڈ بھیجیں",
  authResendSent: "نیا کوڈ بھیجا جا رہا ہے۔",
  authHaveAccount: "پہلے سے اکاؤنٹ ہے؟ سائن ان کریں",
  authNeedAccount: "ابھی اکاؤنٹ نہیں؟ بنائیں",
  authCodeSent:
    "ہم نے {email} پر چھ ہندسوں کا کوڈ بھیجا ہے۔ آگے بڑھنے کے لیے نیچے لکھیں۔",
  authVerified: "آپ کا ای میل تصدیق ہو گیا ہے۔ آگے بڑھنے کے لیے سائن ان کریں۔",
  errNameRequired: "براہِ کرم اپنا نام لکھیں۔",
  errWeakPassword: "پاس ورڈ کم از کم 12 حروف کا ہونا چاہیے۔",
  errEmailTaken: "اس ای میل کا اکاؤنٹ پہلے سے موجود ہے۔ سائن ان کریں۔",
  errInvalidCredentials: "یہ تفصیلات کسی اکاؤنٹ سے مماثل نہیں ہیں۔",
  errNotVerified: "پہلے اپنا ای میل تصدیق کریں۔ کوڈ کے لیے اپنا ان باکس چیک کریں۔",
  errInvalidCode: "یہ کوڈ درست نہیں ہے یا اس کی مدت ختم ہو چکی ہے۔",
  errNetwork: "سرور سے رابطہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔",
  dashTitle: "خوش آمدید، {name}",
  dashSubtitle: "آپ کی اپائنٹمنٹس اور رپورٹس یہاں نظر آئیں گی۔",
  dashSignOut: "سائن آؤٹ کریں",
  dirTitle: "ڈاکٹر",
  dirEmpty: "فی الحال کوئی ڈاکٹر دستیاب نہیں ہے۔",
  bookTitle: "اپائنٹمنٹ بک کریں",
  bookDoctorLabel: "ڈاکٹر",
  bookTimeLabel: "تاریخ اور وقت",
  bookSubmitLabel: "بک کریں",
  bookSuccess: "آپ کی {doctor} کے ساتھ {time} پر اپائنٹمنٹ بک ہو گئی ہے۔",
  apptsTitle: "آپ کی اپائنٹمنٹس",
  apptsEmpty: "ابھی تک آپ کی کوئی اپائنٹمنٹ نہیں ہے۔",
  errDoctorUnavailable: "وہ ڈاکٹر دستیاب نہیں۔ فہرست سے کوئی منتخب کریں۔",
  errInvalidTime: "آگے کی تاریخ اور وقت منتخب کریں۔",
  draftStartLabel: "ڈرافٹ شروع کریں",
  draftContinueLabel: "ڈرافٹ جاری رکھیں",
  draftReadyLabel: "ڈرافٹ تیار ہے",
  draftClosedLabel: "انٹرویو مکمل ہو گیا",
  draftTypeLabel: "انٹرویو کی قسم",
  payLabel: "ادا کریں",
  payContinueLabel: "ادائیگی جاری رکھیں",
  paidLabel: "ادا شدہ",
  payCheckoutTitle: "اپنی ادائیگی کی تصدیق کریں",
  payFeeLabel: "کنسلٹن فیس",
  payDemoNote: "ڈیمو ادائیگی — کوئی اصل پیسے نہیں بدلیں گے۔",
  errAppointmentNotFound: "یہ اپائنٹمنٹ اب دستیاب نہیں ہے۔",
  errDraftFinished: "یہ ڈرافٹ مکمل ہو چکا ہے۔",
  backToDashboard: "اپنے ڈیش بورڈ پر واپس جائیں",
  errDraftNotReady: "پہلے انٹرویو مکمل کریں۔",
  errAlreadyPaid: "یہ اپائنٹمنٹ پہلے ہی ادا ہو چکی ہے۔",
  errPaymentNotFound: "یہ ادائیگی نہیں ملی۔",
  errPaymentFailed: "ادائیگی نہیں ہو سکی۔ دوبارہ کوشش کریں۔",
  meetJoinLabel: "میٹنگ میں شامل ہوں",
  meetPendingNote: "ڈاکٹر وقت آنے پر میٹنگ یہاں کھول دیں گے۔",
  meetWaitTitle: "ڈاکٹر کا انتظار ہے",
  meetOpenTitle: "ڈاکٹر نے میٹنگ کھول دی ہے",
  meetOpenNote: "شامل ہوں دبانے سے میٹنگ نئے ٹیب میں کھلتی ہے۔",
  stepsLabel: "اپائنٹمنٹ کی پیش رفت",
  stepBooked: "بک ہو گئی",
  stepInterview: "انٹرویو",
  stepPayment: "ادائیگی",
  stepMeeting: "میٹنگ",
  stepStateDone: "مکمل",
  stepStateCurrent: "موجودہ مرحلہ",
  stepStateUnavailable: "دستیاب نہیں",
  repBackLabel: "← اپائنٹمنٹس",
  repTitle: "مشاورت سے پہلے کی رپورٹ",
  repViewLabel: "رپورٹ دیکھیں",
  repItemCount: "دیے گئے جوابات · {count} حصے",
  repVerified: "{count} تصدیق شدہ",
  repUnverified: "{count} غیر تصدیق شدہ",
  repNotProvided: "{count} نہیں دیے گئے",
  repMissingNote: "یہ سوالات کے جواب نہیں دیے گئے۔ انہیں خود سے نہیں جوڑا گیا۔",
  repTranscriptLabel: "ترانسکرپٹ ({count} مریض کے جوابات)",
  repTranscriptEmpty: "کوئی ترانسکرپٹ محفوظ نہیں۔",
  repRedFlagNote: "اس انٹرویو میں آپ سے ایمرجنسی یا فوری کیفیت طلب کرنے کا کہا گیا تھا۔",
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
  agreeStart: "زه موافق یم — پیل کړئ",
  agreeSpeak: "زه موافق یم — په آواز ځواب ورکوم",
  consentDetails: "د محرمیت په اړه نور",
  tapToAnswer: "د ځواب لپاره ټک وکړئ",
  stop: "مرکه ودروئ",
  stopYes: "هو، ودروئ",
  stopNo: "نه، بیرته ورشئ",
  callClinic: "کلینیک ته زنګ ووهئ",
  inviteMessage:
    "السلام علیکم. {clinic} غواړي ستاسو له لیدنې مخکې څو ساده پوښتنې وکړي. مهرباني وکړئ دا لینک پرانیزئ او لارښوونې تعقیب کړئ: {link}",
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
  answerOther: "بل څه؟ یې ولیکئ",
  typePlaceholder: "خپل ځواب دلته ولیکئ",
  send: "ځواب ولېږئ",
  skip: "دا پوښتنه پرېږدئ",
  back: "شاته لاړ شئ",
  readAloud: "پوښتنې په لوړ آواز ولولئ",
  mute: "غږ بند کړئ",
  transcript: "ستاسو الفاظ",
  youSaid: "تاسو وویل",
  completedTitle: "مننه — ستاسو کار بشپړ شو",
  completedBody:
    "ستاسو ځوابونه {clinic} کې {doctor} ته لیږل شوي. خپلې کتنې ته راشئ. که ستاسو حالت خراب شي، ژر پاملرنه ترلاسه کړئ.",
  closedTitle: "دا مرکه بشپړه شوې ده",
  closedBody:
    "ستاسو راپور ډاکټر ته لیږل شوی. که څه بدلول غواړئ، له کلینیک سره اړیکه ونیسئ.",
  expiredTitle: "د دې لینک موده پای ته رسیدلې ده",
  expiredBody: "له کلینیک څخه نوی لینک وغواړئ.",
  invalidTitle: "دا لینک سم نه دی",
  invalidBody: "وګورئ چې تاسو د کلینیک بشپړ لینک پرانیستی.",
  emergencyCall: "که بیړنی حالت دی، اوس زنګ ووهئ:",
  emergencyLabel: "بیړنی",
  urgentLabel: "ژر",
  entryTitle: "خپله مرکه پرانیزئ",
  entryBody:
    "کلینیک تاسو ته یو لینک لیږلی دی. د پیل یا دوام لپاره یې دلته پیسټ کړئ. اکاونټ یا پاسورډ ته اړتیا نشته.",
  entryCodeLabel: "د کلینیک لیږل شوی لینک",
  entryCodePlaceholder: "لینک دلته پیسټ کړئ",
  entryOpen: "زما مرکه پرانیزئ",
  entryBadCode: "دا د کلینیک لینک نه ښکاري. مهرباني وکړئ بیا یې وګورئ.",
  errorGeneric: "یوه ستونزه رامنځته شوه. مهرباني وکړئ بیا هڅه وکړئ.",
  retryHint:
    "د دې پوښتنې لپاره ما دا ثبت نه کړ. مهرباني وکړئ په بل ډول ووایاست، یا یې پریږدئ.",
  sendingNext: "ښه ده. ستاسو بله پوښتنه راوړم…",
  errorRate: "ډېرې هڅې. یوه دقیقه وروسته بیا هڅه وکړئ.",
  errorEmpty: "د لیږلو مخکې یو څه ولیکئ یا ووایاست.",
  footer: "د ناروغانو لارښوونه. د ډاکټرانو ملاتړ.",
  privacyNote: "ستاسو ځوابونه یوازې ستاسو کلینیک ته دي.",
  progress: "{answered} له {total} ځوابونه",
  voiceUnavailable: "غږ نشته. تاسو کولای شئ ولیکئ.",
  voiceTranscribing: "ستاسو ریکورډ ترجمهېږي…",
  voiceTranscribeFailed: "ریکورډ نه شوه ترجمه. بیا هڅه کړئ، یا ولیکئ جواب ورکړئ.",
  voiceDetected: "پېژندل شوی: {language}",
  langEng: "انګلیسي",
  langUrd: "اردو",
  langPus: "پښتو",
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
  authLoginTitle: "پخپلې اکاؤنٹ کې سائن ان وکړئ",
  authSignupTitle: "خپل اکاؤنٹ جوړ کړئ",
  authVerifyTitle: "خپله بریښنالیک وڅیک کړئ",
  authNameLabel: "ستاسو نوم",
  authEmailLabel: "بریښنالیک",
  authPasswordLabel: "پاس ورډ",
  authPasswordHint: "لږ تر لږه 12 حروف.",
  authShowPassword: "پټنوم ښکاره کړه",
  authHidePassword: "پټنوم پټ کړه",
  authSignInLabel: "سائن ان",
  authSignUpLabel: "اکاؤنٹ جوړ کړئ",
  authVerifyLabel: "بریښنالیک تایید کړئ",
  authResendLabel: "نوی کوډ واستوئ",
  authResendSent: "نوی کوډ واستول کیږي.",
  authHaveAccount: "مخکې نه شته اکاؤنٹ دی؟ سائن ان وکړئ",
  authNeedAccount: "لا اکاؤنٹ نشته؟ جوړ کړئ",
  authCodeSent: "موږ {email} ته شپږ شمېرو کوډ واستولی دي. د دوام لپاره لاندې ولیکئ.",
  authVerified: "ستاسو بریښنالیک تایید شو. د دوام لپاره سائن ان وکړئ.",
  errNameRequired: "مهرباني وکړئ خپل نوم ولیکئ.",
  errWeakPassword: "پاس ورډ باید لږ تر لږه 12 حروف وي.",
  errEmailTaken: "د دې بریښنالیک اکاؤنٹ مخکې شته دی. سائن ان وکړئ.",
  errInvalidCredentials: "دا تفصیلات له هیڅ اکاؤنټ سره نه مطابقت لري.",
  errNotVerified: "لومړی خپله بریښنالیک تایید کړئ. د کوډ لپاره خپله صندوق وڅیک کړئ.",
  errInvalidCode: "دا کوډ سم نه دی یا د هغې موده پای ته رسیدلې ده.",
  errNetwork: "له سرور سره اړیکه نه شوه. بیا هڅه وکړئ.",
  dashTitle: "ښه راغلاست، {name}",
  dashSubtitle: "ستاسو کتنې او راپورونه دلته لیدل کیږي.",
  dashSignOut: "سائن آؤٹ وکړئ",
  dirTitle: "ډاکټران",
  dirEmpty: "اوسه هیڅ ډاکټر شتون نلري.",
  bookTitle: "اپائنٹمنٹ ورکول",
  bookDoctorLabel: "ډاکټر",
  bookTimeLabel: "نېټه او وخت",
  bookSubmitLabel: "ورکول",
  bookSuccess: "ستاسو په {doctor} سره {time} کې اپائنٹمنٹ ورکړل شوه.",
  apptsTitle: "ستاسو اپائنټمنټونه",
  apptsEmpty: "لا تر اوسه ستاسو هیڅ اپائنټمنټ نشته.",
  errDoctorUnavailable: "هغه ډاکټر شتون نلري. له لیست څخه یوټاکئ.",
  errInvalidTime: "راتلونکې نېټه او وخت وټاکئ.",
  draftStartLabel: "ډرافټ پیل کړئ",
  draftContinueLabel: "ډرافټ دوام ورکړئ",
  draftReadyLabel: "ډرافټ چمتو دی",
  draftClosedLabel: "د انټرویو بشپړ شو",
  draftTypeLabel: "د انټرویو ډول",
  payLabel: "تادیه کړئ",
  payContinueLabel: "تادیه دوام ورکړئ",
  paidLabel: "تادیه شوې",
  payCheckoutTitle: "خپله تادیه تایید کړئ",
  payFeeLabel: "د مشورې فیس",
  payDemoNote: "ډیمو تادیه — څه هم اصلي پیسې نه دي بدلېږي.",
  errAppointmentNotFound: "دا اپائنټمنټ اوس شتون نلري.",
  errDraftFinished: "دا ډرافټ بشپړ شوی دی.",
  backToDashboard: "خپل ډیشبورډ ته بیرته ورشئ",
  errDraftNotReady: "لومړی انټرویو بشپړ کړئ.",
  errAlreadyPaid: "دا اپائنټمنټ مخکېیې تادیه شوې دی.",
  errPaymentNotFound: "دا تادیه ونه موندل شو.",
  errPaymentFailed: "تادیه نه شوه. بیا هڅه کړئ.",
  meetJoinLabel: "د ننګره ته شرکت وکړئ",
  meetPendingNote: "ډاکټر به د وخت په رارسېدو سره ننګره دلته پرانیزي.",
  meetWaitTitle: "د ډاکټر انتظار دی",
  meetOpenTitle: "ډاکټر ننګره پرانیستې ده",
  meetOpenNote: "د شرکت تڼۍ ننګره په نوي ټب کې پرانیزي.",
  stepsLabel: "د اپائنټمنټ پرمختګ",
  stepBooked: "ثبت شو",
  stepInterview: "انټرویو",
  stepPayment: "تادیه",
  stepMeeting: "ننګره",
  stepStateDone: "بشپړ",
  stepStateCurrent: "اوسنی پړاو",
  stepStateUnavailable: "نه شته",
  repBackLabel: "← اپائنټمنټس",
  repTitle: "د مشورې مخکينه راپور",
  repViewLabel: "راپور وګورئ",
  repItemCount: "راپور شوې معلومات · {count} برخې",
  repVerified: "{count} تایید شوي",
  repUnverified: "{count} ناتایید شوي",
  repNotProvided: "{count} نه ورکړل شوي",
  repMissingNote: "دا پوښتنې جواب ونه لرو. دوی پخپله نه ده لیدل شوې.",
  repTranscriptLabel: "ترنسکریپټ ({count} روغتیایارېدلې)",
  repTranscriptEmpty: "څه ترنسکریپټ نه خېځې شوی.",
  repRedFlagNote: "دا انټرویو کې تاسو ته د ننګرې یا فوري مرستې وغوښتل شوې.",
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

export function interpolate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : `{${key}}`,
  );
}

/**
 * Server auth errors arrive as stable codes (see PatientAuthError) because the
 * sentence itself must be chosen per locale. `rate_limited` and `cross_origin`
 * come from the route layer; `network` is raised client-side. An unknown code
 * falls back to the generic string rather than showing a raw code to a patient.
 */
export type PatientAuthErrorCode =
  | "name_required"
  | "weak_password"
  | "email_taken"
  | "invalid_credentials"
  | "not_verified"
  | "invalid_code"
  | "rate_limited"
  | "cross_origin"
  | "network";

/** Only keys whose value is a plain sentence — never consentPoints/introSteps. */
type SentenceKey = {
  [K in keyof PatientCopy]: PatientCopy[K] extends string ? K : never;
}[keyof PatientCopy];

const AUTH_ERROR_KEYS: Record<PatientAuthErrorCode, SentenceKey> = {
  name_required: "errNameRequired",
  weak_password: "errWeakPassword",
  email_taken: "errEmailTaken",
  invalid_credentials: "errInvalidCredentials",
  not_verified: "errNotVerified",
  invalid_code: "errInvalidCode",
  rate_limited: "errorRate",
  cross_origin: "errorGeneric",
  network: "errNetwork",
};

export function authErrorCopy(locale: Locale, code: string): string {
  const copy = patientCopy(locale);
  const key = AUTH_ERROR_KEYS[code as PatientAuthErrorCode];
  return key ? copy[key] : copy.errorGeneric;
}

/**
 * Booking errors follow the auth rule: stable codes from the server, the
 * sentence chosen per locale here. `cross_origin` comes from the route layer
 * and `network` is raised client-side; an unknown code (a future phase adding
 * a code this map has not caught up with) falls back to the generic sentence.
 */
export type BookingErrorCode =
  "doctor_unavailable" | "invalid_time" | "cross_origin" | "network";

const BOOKING_ERROR_KEYS: Record<BookingErrorCode, SentenceKey> = {
  doctor_unavailable: "errDoctorUnavailable",
  invalid_time: "errInvalidTime",
  cross_origin: "errorGeneric",
  network: "errNetwork",
};

export function bookingErrorCopy(locale: Locale, code: string): string {
  const copy = patientCopy(locale);
  const key = BOOKING_ERROR_KEYS[code as BookingErrorCode];
  return key ? copy[key] : copy.errorGeneric;
}

/**
 * Draft errors (Phase 4) follow the same rule again: stable codes from the
 * server, the sentence chosen per locale here. `invalid_template` is not
 * something a patient can trigger through the UI (the select is constrained),
 * so it falls back to the generic sentence like an unknown code would.
 */
export type DraftErrorCode =
  | "appointment_not_found"
  | "invalid_template"
  | "already_finished"
  | "cross_origin"
  | "network";

const DRAFT_ERROR_KEYS: Record<DraftErrorCode, SentenceKey> = {
  appointment_not_found: "errAppointmentNotFound",
  invalid_template: "errorGeneric",
  already_finished: "errDraftFinished",
  cross_origin: "errorGeneric",
  network: "errNetwork",
};

export function draftErrorCopy(locale: Locale, code: string): string {
  const copy = patientCopy(locale);
  const key = DRAFT_ERROR_KEYS[code as DraftErrorCode];
  return key ? copy[key] : copy.errorGeneric;
}

/**
 * Payment errors (Phase 5): the same rule a third time — stable codes from
 * the server, the sentence chosen per locale here.
 */
export type PaymentErrorCode =
  | "appointment_not_found"
  | "draft_not_ready"
  | "already_paid"
  | "payment_not_found"
  | "payment_failed"
  | "cross_origin"
  | "network";

const PAYMENT_ERROR_KEYS: Record<PaymentErrorCode, SentenceKey> = {
  appointment_not_found: "errAppointmentNotFound",
  draft_not_ready: "errDraftNotReady",
  already_paid: "errAlreadyPaid",
  payment_not_found: "errPaymentNotFound",
  payment_failed: "errPaymentFailed",
  cross_origin: "errorGeneric",
  network: "errNetwork",
};

export function paymentErrorCopy(locale: Locale, code: string): string {
  const copy = patientCopy(locale);
  const key = PAYMENT_ERROR_KEYS[code as PaymentErrorCode];
  return key ? copy[key] : copy.errorGeneric;
}
