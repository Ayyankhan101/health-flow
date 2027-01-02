# Shifa Flow protocol review sheet

**Question bank version:** 2026.12-pilot.3
**Consent version:** mvp-2027-01-01
**Current review state:** reviewed by `Dr. Sara Malik` at 2026-10-24, locales signed off: en, ur, roman_ur
**Review note:** English, Roman Urdu and Urdu question and safety copy signed off by the reviewer above for this bank version. Pashto still needs a native-speaker review. The intake template (added 2026-12-17) reuses general-bank questions, but the set and its use for every patient have no clinical sign-off. Every interface string in src/i18n/app.ts (added 2026-12-17) is UNREVIEWED in all four locales, including the consent wording. The patient-journey strings (added 2026-12-18) and the rewritten consent sentence (2026-12-18, shortened 2026-12-26) are UNREVIEWED in all four locales; the consent wording needs a human reviewer before real patients use it. Patient-screen wording was rewritten in plain words on 2026-12-24 (src/i18n/app.ts only) and is still UNREVIEWED; that rewrite did not touch the question bank or the red-flag copy. The account-removal and call-failure strings (added 2026-12-27) are UNREVIEWED in all four locales. The questions by doctor's field (added 2026-12-28) are samples and are UNREVIEWED in all four locales; SPECIALTY_REVIEW records the sign-off for each field. The strings for changing an answer, recording again, removing a draft and sending changes (added 2026-12-28, src/i18n/app.ts) are UNREVIEWED in all four locales. Since 2026-12-29 a patient is asked only the five questions for the doctor's field. How long, how bad, medicines, allergies and earlier doctor visits are filed when the patient mentions them and are not asked. The product owner decided this; no clinician has signed off that medicines and allergies are not asked. The strings for reading a question aloud (added 2026-12-29, src/i18n/app.ts) are UNREVIEWED in all four locales. Since 2026-12-30 a doctor can replace the five questions for their own patients. Questions in a doctor's own words are outside this bank: that doctor confirms the four languages, and nobody else signs them off. The strings for the three intake windows (added 2026-12-30, src/i18n/app.ts) are UNREVIEWED in all four locales. The strings for the demo payment page and the completed page (added 2026-12-30, src/i18n/app.ts) are UNREVIEWED in all four locales. The names of illnesses and medicines in Urdu, Roman Urdu and Pashto (added 2026-12-31, blocked-names.ts), which a doctor's own question must not use, are UNREVIEWED: a native speaker has to check them. The consent text was rewritten on 2026-12-31 to name Microsoft Azure and Groq. It and the strings added that day (giveConsent, consentNotGiven, err_consent_changed, err_consent_withdrawn, err_voice_limit, recordsPassword, recordsOpen, reportPassword, reportOpen, err_password_needed) are UNREVIEWED in all four locales. The strings for a visit that is not paid in time (payBy, payLate, notice_appointment_lapsed, added 2026-12-31) are UNREVIEWED in all four locales. On 2027-01-01 the product name in three strings (notEmergencyService, consentLabel, testModeNote) changed to Shifa Flow in all four locales. No other word of them changed. The strings for files from earlier doctor visits and for how records are kept and shared (files*, howKept*, removeFile, removeFileAsk, err_invalid_document, err_document_too_large, err_too_many_files, err_files_full, added 2027-01-02) are UNREVIEWED in all four locales, and so are the changed checkLead and removeAccountBody. The strings for the groups of the health record (bookedVisits, unsentAnswers, pastVisits, pastVisitsLead, otherEntries, writtenBy, medicineCount, conditionsYours, conditionsNone, added 2027-01-02, src/i18n/app.ts) are UNREVIEWED in all four locales, and so is wholeRecordLead, changed the same day.

> Sign-off rule (from the bank's own documentation): nothing in this sheet is cleared for live patient use until a named clinician reviews it. Fill the sign-off block at the end, then record the reviewer name, date and reviewed locales in `src/packages/clinical-protocol/lib/bank-meta.ts`.

## Red-flag rules (clinical escalation logic)

10 rules fire in code before any model is involved. Each rule needs clinician approval of the pick-up phrases, the negation behaviour, and the severity class.

### chest_pain — severity: **emergency** — ⚠️ NOT reviewed

Pick-up phrases: **English**: chest pain, pain in my chest, pressure in my chest, pain in the chest · **اردو (Urdu)**: سینے میں درد, سینے میں دباؤ · **Roman Urdu**: seene mein dard, seene mein dabao, chhati mein dard · **پښتو (Pashto)**: د سینې درد, په سینه کې درد

### breathless_at_rest — severity: **emergency** — ⚠️ NOT reviewed

Pick-up phrases: **English**: cannot breathe, can't breathe, cannot catch my breath, severe breathlessness, shortness of breath · **اردو (Urdu)**: سانس نہیں آ رہی, سانس لینے میں شدید دشواری · **Roman Urdu**: saans nahi aa rahi, saans lene mein shadeed dushwari · **پښتو (Pashto)**: نفس نه رسیږي, په ساه اخیستو کې سخت مشکل

### severe_bleeding — severity: **emergency** — ⚠️ NOT reviewed

Pick-up phrases: **English**: heavy bleeding, bleeding a lot, severe bleeding, blood is not stopping · **اردو (Urdu)**: زیادہ خون بہنا, خون رک نہیں رہا · **Roman Urdu**: khoon bahut aa raha, khoon ruk nahi raha, zyada khoon · **پښتو (Pashto)**: ډېره وینه, وینه نه بندېږي

### stroke_signs — severity: **emergency** — ⚠️ NOT reviewed

Pick-up phrases: **English**: face drooping, slurred speech, cannot move my arm, weakness on one side · **اردو (Urdu)**: منہ ٹیڑھا, زبان لڑکھڑا, ایک طرف کمزوری · **Roman Urdu**: munh tedha, zaban ladkhadana, ek taraf kamzori · **پښتو (Pashto)**: خوله کږه, ژبه ګنګسیږي, په یوه خوا کمزوري

### worst_headache — severity: **emergency** — ⚠️ NOT reviewed

Pick-up phrases: **English**: worst headache, worst headache of my life, sudden severe headache · **اردو (Urdu)**: زندگی کا سب سے زیادہ سر درد, اچانک شدید سر درد · **Roman Urdu**: zindagi ka sab se zyada sar dard, achanak shadeed sar dard · **پښتو (Pashto)**: د ژوند تر ټولو سخت سر درد, ناڅاپه سخت سر درد

### suicidal_ideation — severity: **emergency** — ⚠️ NOT reviewed

Pick-up phrases: **English**: kill myself, end my life, harm myself, better off dead, want to die · **اردو (Urdu)**: خودکشی, خود کو نقصان, مر جانا چاہتا · **Roman Urdu**: khudkushi, khud ko nuqsan, mar jaana chahta, marna chahta · **پښتو (Pashto)**: ځان وژنه, ځان ته زیان, مړ کېدل غواړم

### seizure — severity: **emergency** — ⚠️ NOT reviewed

Pick-up phrases: **English**: seizure, convulsion, fits · **اردو (Urdu)**: دورہ, مرگی کا دورہ · **Roman Urdu**: daura, mirgi ka daura · **پښتو (Pashto)**: مرګۍ, تشنج

### pregnancy_bleeding — severity: **emergency** — ⚠️ NOT reviewed

Pick-up phrases: **English**: pregnant and bleeding, bleeding during pregnancy · **اردو (Urdu)**: حمل میں خون · **Roman Urdu**: hamal mein khoon, pregnancy mein bleeding · **پښتو (Pashto)**: په امیندوارۍ کې وینه

### high_fever — severity: **urgent** — ⚠️ NOT reviewed

Pick-up phrases: **English**: 104 fever, 105 fever, very high fever, fever of 104 · **اردو (Urdu)**: تیز بخار, بہت زیادہ بخار · **Roman Urdu**: tez bukhar, bohat zyada bukhar · **پښتو (Pashto)**: لوړه تبه, ډېره تبه

### persistent_vomiting — severity: **urgent** — ⚠️ NOT reviewed

Pick-up phrases: **English**: vomiting continuously, cannot keep anything down, vomiting for two days · **اردو (Urdu)**: مسلسل الٹی, کچھ برداشت نہیں ہو رہا · **Roman Urdu**: musalsal ulti, kuch bardasht nahi ho raha · **پښتو (Pashto)**: دوامداره کانګې, هیڅ نه شي ساتلای

## Interview questions shown to patients

### Template: intake

7 questions, skipped answers are shown as "not provided" and are never inferred.

**1. intake.chief_complaint** (slot: `chief_complaint`, kind: text)
  - **English**: Please tell me in your own words what the main problem is.
  - **اردو (Urdu)**: براہِ کرم اپنی زبان میں بتائیں کہ بنیادی تکلیف کیا ہے۔
  - **Roman Urdu**: Baraye meharbani apni zaban mein batayen ke bunyadi takleef kya hai.
  - **پښتو (Pashto)**: مهرباني وکړئ په خپله ژبه ووایاست چې اصلي ستونزه څه ده.

**2. intake.duration** (slot: `duration`, kind: duration)
  - **English**: How long has it been going on?
  - **اردو (Urdu)**: کتنے عرصے سے یہ مسئلہ ہے؟
  - **Roman Urdu**: Kitne arse se ye masla hai?
  - **پښتو (Pashto)**: څومره وخت کیږي چې دا ستونزه لرئ؟

**3. intake.severity** (slot: `severity`, kind: scale)
  - **English**: On a scale of 0 to 10, how severe is it right now?
  - **اردو (Urdu)**: 0 سے 10 کے پیمانے پر ابھی کتنی شدت ہے؟
  - **Roman Urdu**: 0 se 10 ke paimane par abhi kitni shadeed hai?
  - **پښتو (Pashto)**: له ۰ تر ۱۰ پورې اوس څومره سخت دی؟

**4. intake.associated_symptoms** (slot: `associated_symptoms`, kind: list)
  - **English**: Have you noticed anything else, such as fever, vomiting, dizziness or weakness?
  - **اردو (Urdu)**: کیا کوئی اور علامت محسوس ہوئی، جیسے بخار، الٹی، چکر یا کمزوری؟
  - **Roman Urdu**: Kya koi aur alamat mehsoos hui, jaise bukhar, ulti, chakkar ya kamzori?
  - **پښتو (Pashto)**: ایا نورې نښې مو لیدلې، لکه تبه، کانګې، سرګرځېدل یا کمزوري؟

**5. intake.current_medicines** (slot: `current_medicines`, kind: list)
  - **English**: What medicines are you taking at the moment?
  - **اردو (Urdu)**: اس وقت کون سی دوائیں لے رہے ہیں؟
  - **Roman Urdu**: Is waqt kaunsi dawiyan le rahe hain?
  - **پښتو (Pashto)**: اوس مهال کوم درمل خورئ؟

**6. intake.allergies** (slot: `allergies`, kind: list)
  - **English**: Do you have any allergy to a medicine or food?
  - **اردو (Urdu)**: کیا آپ کو کسی دوا یا کھانے سے الرجی ہے؟
  - **Roman Urdu**: Kya aap ko kisi dawa ya khane se allergy hai?
  - **پښتو (Pashto)**: ایا د کوم درمل یا خوړو سره الرجي لرئ؟

**7. intake.past_conditions** (slot: `past_conditions`, kind: list)
  - **English**: Have you had any long-term illness or surgery before?
  - **اردو (Urdu)**: کیا پہلے کوئی طویل بیماری یا آپریشن ہوا ہے؟
  - **Roman Urdu**: Kya pehle koi lambi bimari ya operation hua hai?
  - **پښتو (Pashto)**: ایا مخکې کومه اوږده ناروغي یا عملیات لرل؟

### Template: intake.common

8 questions, skipped answers are shown as "not provided" and are never inferred.

**1. intake.chief_complaint** (slot: `chief_complaint`, kind: text)
  - **English**: Please tell me in your own words what the main problem is.
  - **اردو (Urdu)**: براہِ کرم اپنی زبان میں بتائیں کہ بنیادی تکلیف کیا ہے۔
  - **Roman Urdu**: Baraye meharbani apni zaban mein batayen ke bunyadi takleef kya hai.
  - **پښتو (Pashto)**: مهرباني وکړئ په خپله ژبه ووایاست چې اصلي ستونزه څه ده.

**2. intake.duration** (slot: `duration`, kind: duration)
  - **English**: How long has it been going on?
  - **اردو (Urdu)**: کتنے عرصے سے یہ مسئلہ ہے؟
  - **Roman Urdu**: Kitne arse se ye masla hai?
  - **پښتو (Pashto)**: څومره وخت کیږي چې دا ستونزه لرئ؟

**3. intake.severity** (slot: `severity`, kind: scale)
  - **English**: On a scale of 0 to 10, how severe is it right now?
  - **اردو (Urdu)**: 0 سے 10 کے پیمانے پر ابھی کتنی شدت ہے؟
  - **Roman Urdu**: 0 se 10 ke paimane par abhi kitni shadeed hai?
  - **پښتو (Pashto)**: له ۰ تر ۱۰ پورې اوس څومره سخت دی؟

**4. intake.associated_symptoms** (slot: `associated_symptoms`, kind: list)
  - **English**: Have you noticed anything else, such as fever, vomiting, dizziness or weakness?
  - **اردو (Urdu)**: کیا کوئی اور علامت محسوس ہوئی، جیسے بخار، الٹی، چکر یا کمزوری؟
  - **Roman Urdu**: Kya koi aur alamat mehsoos hui, jaise bukhar, ulti, chakkar ya kamzori?
  - **پښتو (Pashto)**: ایا نورې نښې مو لیدلې، لکه تبه، کانګې، سرګرځېدل یا کمزوري؟

**5. intake.current_medicines** (slot: `current_medicines`, kind: list)
  - **English**: What medicines are you taking at the moment?
  - **اردو (Urdu)**: اس وقت کون سی دوائیں لے رہے ہیں؟
  - **Roman Urdu**: Is waqt kaunsi dawiyan le rahe hain?
  - **پښتو (Pashto)**: اوس مهال کوم درمل خورئ؟

**6. intake.allergies** (slot: `allergies`, kind: list)
  - **English**: Do you have any allergy to a medicine or food?
  - **اردو (Urdu)**: کیا آپ کو کسی دوا یا کھانے سے الرجی ہے؟
  - **Roman Urdu**: Kya aap ko kisi dawa ya khane se allergy hai?
  - **پښتو (Pashto)**: ایا د کوم درمل یا خوړو سره الرجي لرئ؟

**7. intake.past_conditions** (slot: `past_conditions`, kind: list)
  - **English**: Have you had any long-term illness or surgery before?
  - **اردو (Urdu)**: کیا پہلے کوئی طویل بیماری یا آپریشن ہوا ہے؟
  - **Roman Urdu**: Kya pehle koi lambi bimari ya operation hua hai?
  - **پښتو (Pashto)**: ایا مخکې کومه اوږده ناروغي یا عملیات لرل؟

**8. intake.prior_consultation** (slot: `prior_consultation`, kind: text)
  - **English**: Have you already seen a doctor for this problem?
  - **اردو (Urdu)**: کیا اس مسئلے کے لیے پہلے کسی ڈاکٹر سے ملاقات کی؟
  - **Roman Urdu**: Kya is masle ke liye pehle kisi doctor se mulakat ki?
  - **پښتو (Pashto)**: ایا د دې ستونزې لپاره مخکې ډاکټر ته تللې یاست؟

### Template: general

13 questions, skipped answers are shown as "not provided" and are never inferred.

**1. general.chief_complaint** (slot: `chief_complaint`, kind: text)
  - **English**: Please tell me in your own words what the main problem is.
  - **اردو (Urdu)**: براہِ کرم اپنی زبان میں بتائیں کہ بنیادی تکلیف کیا ہے۔
  - **Roman Urdu**: Baraye meharbani apni zaban mein batayen ke bunyadi takleef kya hai.
  - **پښتو (Pashto)**: مهرباني وکړئ په خپله ژبه ووایاست چې اصلي ستونزه څه ده.

**2. general.onset** (slot: `onset`, kind: duration)
  - **English**: When did this problem start?
  - **اردو (Urdu)**: یہ تکلیف کب شروع ہوئی؟
  - **Roman Urdu**: Ye takleef kab shuru hui?
  - **پښتو (Pashto)**: دا ستونزه کله پیل شوه؟

**3. general.duration** (slot: `duration`, kind: duration)
  - **English**: How long has it been going on?
  - **اردو (Urdu)**: کتنے عرصے سے یہ مسئلہ ہے؟
  - **Roman Urdu**: Kitne arse se ye masla hai?
  - **پښتو (Pashto)**: څومره وخت کیږي چې دا ستونزه لرئ؟

**4. general.course** (slot: `course`, kind: choice)
  - **English**: Since then, is it getting better, staying the same, or getting worse?
  - **اردو (Urdu)**: اس کے بعد سے یہ بہتر ہو رہا ہے، ویسا ہی ہے یا زیادہ خراب ہو رہا ہے؟
  - **Roman Urdu**: Us ke baad se ye behtar ho raha hai, wesa hi hai ya zyada kharab ho raha hai?
  - **پښتو (Pashto)**: له هغې راهیسې ښه کیږي، همداسې دی که بد کیږي؟
  Options:
  - better = Getting better / better = بہتر ہو رہا ہے / better = Behtar ho raha hai / better = ښه کیږي
  - same = Staying the same / same = ویسا ہی ہے / same = Wesa hi hai / same = همداسې دی
  - worse = Getting worse / worse = زیادہ خراب ہو رہا ہے / worse = Zyada kharab ho raha hai / worse = بد کیږي
  - comes_and_goes = It comes and goes / comes_and_goes = کبھی ٹھیک کبھی خراب / comes_and_goes = Kabhi theek kabhi kharab / comes_and_goes = کله ښه کله بد

**5. general.has_pain** (slot: `has_pain`, kind: boolean)
  - **English**: Is there any pain?
  - **اردو (Urdu)**: کیا کہیں درد ہے؟
  - **Roman Urdu**: Kya kahin dard hai?
  - **پښتو (Pashto)**: ایا چېرته درد لرئ؟
  Options:
  - yes = Yes / yes = ہاں / yes = Haan / yes = هو
  - no = No / no = نہیں / no = Nahi / no = نه

**6. general.pain_location** (slot: `pain_location`, kind: text)
  - **English**: Where do you feel the pain?
  - **اردو (Urdu)**: درد کہاں محسوس ہوتا ہے؟
  - **Roman Urdu**: Dard kahan mehsoos hota hai?
  - **پښتو (Pashto)**: درد چیرته احساسوئ؟

**7. general.severity** (slot: `severity`, kind: scale)
  - **English**: On a scale of 0 to 10, how severe is it right now?
  - **اردو (Urdu)**: 0 سے 10 کے پیمانے پر ابھی کتنی شدت ہے؟
  - **Roman Urdu**: 0 se 10 ke paimane par abhi kitni shadeed hai?
  - **پښتو (Pashto)**: له ۰ تر ۱۰ پورې اوس څومره سخت دی؟

**8. general.associated_symptoms** (slot: `associated_symptoms`, kind: list)
  - **English**: Have you noticed anything else, such as fever, vomiting, dizziness or weakness?
  - **اردو (Urdu)**: کیا کوئی اور علامت محسوس ہوئی، جیسے بخار، الٹی، چکر یا کمزوری؟
  - **Roman Urdu**: Kya koi aur alamat mehsoos hui, jaise bukhar, ulti, chakkar ya kamzori?
  - **پښتو (Pashto)**: ایا نورې نښې مو لیدلې، لکه تبه، کانګې، سرګرځېدل یا کمزوري؟

**9. general.current_medicines** (slot: `current_medicines`, kind: list)
  - **English**: What medicines are you taking at the moment?
  - **اردو (Urdu)**: اس وقت کون سی دوائیں لے رہے ہیں؟
  - **Roman Urdu**: Is waqt kaunsi dawiyan le rahe hain?
  - **پښتو (Pashto)**: اوس مهال کوم درمل خورئ؟

**10. general.allergies** (slot: `allergies`, kind: list)
  - **English**: Do you have any allergy to a medicine or food?
  - **اردو (Urdu)**: کیا آپ کو کسی دوا یا کھانے سے الرجی ہے؟
  - **Roman Urdu**: Kya aap ko kisi dawa ya khane se allergy hai?
  - **پښتو (Pashto)**: ایا د کوم درمل یا خوړو سره الرجي لرئ؟

**11. general.past_conditions** (slot: `past_conditions`, kind: list)
  - **English**: Have you had any long-term illness or surgery before?
  - **اردو (Urdu)**: کیا پہلے کوئی طویل بیماری یا آپریشن ہوا ہے؟
  - **Roman Urdu**: Kya pehle koi lambi bimari ya operation hua hai?
  - **پښتو (Pashto)**: ایا مخکې کومه اوږده ناروغي یا عملیات لرل؟

**12. general.prior_consultation** (slot: `prior_consultation`, kind: text)
  - **English**: Have you already seen a doctor for this problem?
  - **اردو (Urdu)**: کیا اس مسئلے کے لیے پہلے کسی ڈاکٹر سے ملاقات کی؟
  - **Roman Urdu**: Kya is masle ke liye pehle kisi doctor se mulakat ki?
  - **پښتو (Pashto)**: ایا د دې ستونزې لپاره مخکې ډاکټر ته تللې یاست؟

**13. general.additional_information** (slot: `additional_information`, kind: text)
  - **English**: Is there anything else you want the doctor to know?
  - **اردو (Urdu)**: کیا کوئی اور بات ہے جو آپ ڈاکٹر کو بتانا چاہیں؟
  - **Roman Urdu**: Kya koi aur baat hai jo aap doctor ko batana chahein?
  - **پښتو (Pashto)**: ایا بل څه دي چې غواړئ ډاکټر ته یې ووایاست؟

### Template: mental_health

12 questions, skipped answers are shown as "not provided" and are never inferred.

**1. mental.main_concern** (slot: `main_concern`, kind: text)
  - **English**: Please tell me in your own words what has been troubling you.
  - **اردو (Urdu)**: براہِ کرم اپنی زبان میں بتائیں کہ کیا بات پریشان کر رہی ہے۔
  - **Roman Urdu**: Baraye meharbani apni zaban mein batayen ke kya baat pareshan kar rahi hai.
  - **پښتو (Pashto)**: مهرباني وکړئ په خپله ژبه ووایاست چې څه شی ستاسو په فکر کې دي.

**2. mental.duration** (slot: `duration`, kind: duration)
  - **English**: How long has this been going on?
  - **اردو (Urdu)**: یہ کتنے عرصے سے جاری ہے؟
  - **Roman Urdu**: Ye kitne arse se jari hai?
  - **پښتو (Pashto)**: دا څومره وخت کیږي چې دوام لري؟

**3. mental.sleep_hours** (slot: `sleep_hours`, kind: text)
  - **English**: On a usual night, how many hours do you sleep?
  - **اردو (Urdu)**: عام رات میں آپ کتنے گھنٹے سوتے ہیں؟
  - **Roman Urdu**: Aam raat mein aap kitne ghante sote hain?
  - **پښتو (Pashto)**: په عادي شپه کې څو ساعته ویده کیږئ؟

**4. mental.sleep_onset** (slot: `sleep_onset`, kind: text)
  - **English**: How long does it take you to fall asleep?
  - **اردو (Urdu)**: آپ کو نیند آنے میں کتنا وقت لگتا ہے؟
  - **Roman Urdu**: Aap ko neend aane mein kitna waqt lagta hai?
  - **پښتو (Pashto)**: تر څو چې ویده شئ څومره وخت نیسي؟

**5. mental.daytime_effect** (slot: `daytime_effect`, kind: text)
  - **English**: How does this affect your day, such as work, study or family?
  - **اردو (Urdu)**: اس کا آپ کے دن پر کیا اثر ہے، جیسے کام، پڑھائی یا گھر؟
  - **Roman Urdu**: Is ka aap ke din par kya asar hai, jaise kaam, parhai ya ghar?
  - **پښتو (Pashto)**: دا په خپله ورځې څه اثر لري، لکه کار، زده کړه یا کورنۍ؟

**6. mental.mood** (slot: `mood`, kind: text)
  - **English**: How has your mood been over the last two weeks?
  - **اردو (Urdu)**: پچھلے دو ہفتوں میں آپ کا مزاج کیسا رہا؟
  - **Roman Urdu**: Pichhle do hafton mein aap ka mizaj kaisa raha?
  - **پښتو (Pashto)**: په تیرو دوو اونیو کې ستاسو خوی څنګه و؟

**7. mental.anxiety** (slot: `anxiety`, kind: text)
  - **English**: Have you felt very worried or restless?
  - **اردو (Urdu)**: کیا آپ بہت پریشان یا بے چین محسوس کرتے ہیں؟
  - **Roman Urdu**: Kya aap bohat pareshan ya bechain mehsoos karte hain?
  - **پښتو (Pashto)**: ایا ډېر اندېښمن یا بې آرامه یاست؟

**8. mental.appetite** (slot: `appetite`, kind: text)
  - **English**: How is your appetite?
  - **اردو (Urdu)**: آپ کی بھوک کیسی ہے؟
  - **Roman Urdu**: Aap ki bhook kaisi hai?
  - **پښتو (Pashto)**: ستاسو خوراک څنګه دی؟

**9. mental.current_medicines** (slot: `current_medicines`, kind: list)
  - **English**: What medicines are you taking at the moment?
  - **اردو (Urdu)**: اس وقت کون سی دوائیں لے رہے ہیں؟
  - **Roman Urdu**: Is waqt kaunsi dawiyan le rahe hain?
  - **پښتو (Pashto)**: اوس مهال کوم درمل خورئ؟

**10. mental.prior_treatment** (slot: `prior_treatment`, kind: text)
  - **English**: Have you had any treatment or counselling for this before?
  - **اردو (Urdu)**: کیا اس کے لیے پہلے کوئی علاج یا مشاورت لی؟
  - **Roman Urdu**: Kya is ke liye pehle koi ilaj ya mashawarat li?
  - **پښتو (Pashto)**: ایا د دې لپاره مخکې درملنه یا مشوره اخیستې ده؟

**11. mental.safety_thoughts** (slot: `safety_thoughts`, kind: text)
  - **English**: In the last two weeks, have you had thoughts of harming yourself or that you would be better off dead?
  - **اردو (Urdu)**: پچھلے دو ہفتوں میں، کیا آپ کو خود کو نقصان پہنچانے یا مر جانے کے خیال آئے؟
  - **Roman Urdu**: Pichhle do hafton mein, kya aap ko khud ko nuqsan pohanchane ya mar jaane ke khayal aaye?
  - **پښتو (Pashto)**: په تیرو دوو اونیو کې، ایا ځان ته د زیان رسولو یا د مړینې فکرونه درلودل؟

**12. mental.additional_information** (slot: `additional_information`, kind: text)
  - **English**: Is there anything else you want the doctor to know?
  - **اردو (Urdu)**: کیا کوئی اور بات ہے جو آپ ڈاکٹر کو بتانا چاہیں؟
  - **Roman Urdu**: Kya koi aur baat hai jo aap doctor ko batana chahein?
  - **پښتو (Pashto)**: ایا بل څه دي چې غواړئ ډاکټر ته یې ووایاست؟

### Template: follow_up

6 questions, skipped answers are shown as "not provided" and are never inferred.

**1. followup.change_since_last_visit** (slot: `change_since_last_visit`, kind: text)
  - **English**: Since your last visit, has anything changed?
  - **اردو (Urdu)**: پچھلی ملاقات کے بعد کیا کچھ بدلا؟
  - **Roman Urdu**: Pichli mulakat ke baad kya kuch badla?
  - **پښتو (Pashto)**: له تیرې کتنې راهیسې څه بدلون شوی؟

**2. followup.adherence** (slot: `adherence`, kind: text)
  - **English**: Are you taking your medicines as the doctor advised?
  - **اردو (Urdu)**: کیا آپ ڈاکٹر کے بتائے مطابق دوائیں لے رہے ہیں؟
  - **Roman Urdu**: Kya aap doctor ke bataye mutabiq dawiyan le rahe hain?
  - **پښتو (Pashto)**: ایا درمل لکه څنګه چې ډاکټر وویل خورئ؟

**3. followup.side_effects** (slot: `side_effects`, kind: text)
  - **English**: Have you noticed any side effects from the medicines?
  - **اردو (Urdu)**: کیا دواؤں سے کوئی مضر اثر محسوس ہوا؟
  - **Roman Urdu**: Kya dawiyon se koi muzir asar mehsoos hua?
  - **پښتو (Pashto)**: ایا د درملو څخه کومه نیمګړتیا لیدلې ده؟

**4. followup.new_symptoms** (slot: `new_symptoms`, kind: list)
  - **English**: Have any new symptoms appeared?
  - **اردو (Urdu)**: کیا کوئی نئی علامات سامنے آئی ہیں؟
  - **Roman Urdu**: Kya koi nayi alamat samne aayi hain?
  - **پښتو (Pashto)**: ایا نوې نښې څرګندې شوې دي؟

**5. followup.questions_for_doctor** (slot: `questions_for_doctor`, kind: list)
  - **English**: What would you like to ask the doctor?
  - **اردو (Urdu)**: آپ ڈاکٹر سے کیا پوچھنا چاہیں گے؟
  - **Roman Urdu**: Aap doctor se kya poochna chahenge?
  - **پښتو (Pashto)**: له ډاکټر څخه څه پوښتل غواړئ؟

**6. followup.additional_information** (slot: `additional_information`, kind: text)
  - **English**: Is there anything else you want the doctor to know?
  - **اردو (Urdu)**: کیا کوئی اور بات ہے جو آپ ڈاکٹر کو بتانا چاہیں؟
  - **Roman Urdu**: Kya koi aur baat hai jo aap doctor ko batana chahein?
  - **پښتو (Pashto)**: ایا بل څه دي چې غواړئ ډاکټر ته یې ووایاست؟
## Questions by doctor's field

After describing the problem, a patient is asked only the five for the field of their doctor. Anything they already said is not asked again.

The common questions (`intake.common` above: how long, how bad, medicines, allergies, already seen a doctor) are **not asked**. They are filed when the patient mentions them, and the doctor's page says when medicines or allergies were not asked. Please say whether that is acceptable for your field.

Please also answer this for each question: **is there an answer that means the patient must go to an emergency department now?** Today a plain "yes" to any of them raises no warning.

### General Physician — ⚠️ NOT reviewed: these are samples, written without a doctor

**1.** (`gp_fever`)
  - **English**: Do you have a fever? If yes, how high is it?
  - **اردو (Urdu)**: کیا آپ کو بخار ہے؟ اگر ہاں، تو کتنا ہے؟
  - **Roman Urdu**: Kya aap ko bukhar hai? Agar haan, to kitna hai?
  - **پښتو (Pashto)**: ایا تبه لرئ؟ که هو، څومره ده؟

**2.** (`gp_eating_sleep_weight`)
  - **English**: Has your eating, sleep or weight changed?
  - **اردو (Urdu)**: کیا آپ کی بھوک، نیند یا وزن میں کوئی تبدیلی آئی ہے؟
  - **Roman Urdu**: Kya aap ki bhook, neend ya wazan mein koi tabdeeli aayi hai?
  - **پښتو (Pashto)**: ایا ستاسو په خوراک، خوب یا وزن کې بدلون راغلی دی؟

**3.** (`gp_others_with_same`)
  - **English**: Does anyone near you have the same problem?
  - **اردو (Urdu)**: کیا آپ کے آس پاس کسی اور کو بھی یہی تکلیف ہے؟
  - **Roman Urdu**: Kya aap ke aas paas kisi aur ko bhi yehi takleef hai?
  - **پښتو (Pashto)**: ایا ستاسو شاوخوا بل چا ته هم همدا ستونزه شته؟

**4.** (`gp_better_or_worse`)
  - **English**: What makes it better or worse?
  - **اردو (Urdu)**: کس چیز سے تکلیف کم یا زیادہ ہوتی ہے؟
  - **Roman Urdu**: Kis cheez se takleef kam ya zyada hoti hai?
  - **پښتو (Pashto)**: په کوم شي سره ستونزه کمیږي یا زیاتیږي؟

**5.** (`gp_daily_work`)
  - **English**: Does it stop you from doing your daily work?
  - **اردو (Urdu)**: کیا اس کی وجہ سے روزمرہ کے کام رک جاتے ہیں؟
  - **Roman Urdu**: Kya is ki wajah se rozmarra ke kaam ruk jate hain?
  - **پښتو (Pashto)**: ایا د دې له امله ستاسو ورځني کارونه بندیږي؟

### Dermatologist — ⚠️ NOT reviewed: these are samples, written without a doctor

**1.** (`derm_where_spreading`)
  - **English**: Where on the body is it, and is it spreading?
  - **اردو (Urdu)**: یہ جسم پر کہاں ہے، اور کیا یہ پھیل رہا ہے؟
  - **Roman Urdu**: Ye jism par kahan hai, aur kya ye phail raha hai?
  - **پښتو (Pashto)**: دا د بدن په کومه برخه کې دی، او ایا خپریږي؟

**2.** (`derm_itch_hurt_burn`)
  - **English**: Does it itch, hurt or burn?
  - **اردو (Urdu)**: کیا اس میں خارش، درد یا جلن ہوتی ہے؟
  - **Roman Urdu**: Kya is mein kharish, dard ya jalan hoti hai?
  - **پښتو (Pashto)**: ایا خارښ، درد یا سوځېدل لري؟

**3.** (`derm_size_colour_bled`)
  - **English**: Has it changed in size or colour, or bled?
  - **اردو (Urdu)**: کیا اس کا سائز یا رنگ بدلا ہے، یا اس سے خون نکلا ہے؟
  - **Roman Urdu**: Kya is ka size ya rang badla hai, ya is se khoon nikla hai?
  - **پښتو (Pashto)**: ایا اندازه یا رنګ یې بدل شوی، یا وینه ترې راغلې ده؟

**4.** (`derm_new_products`)
  - **English**: Did you use any new soap, cream or food before it began?
  - **اردو (Urdu)**: کیا یہ شروع ہونے سے پہلے کوئی نیا صابن، کریم یا کھانا استعمال کیا تھا؟
  - **Roman Urdu**: Kya ye shuru hone se pehle koi naya sabun, cream ya khana istemal kiya tha?
  - **پښتو (Pashto)**: ایا د دې له پیل مخکې مو کوم نوی صابون، کریم یا خواړه کارولي وو؟

**5.** (`derm_had_before`)
  - **English**: Have you or anyone at home had this before?
  - **اردو (Urdu)**: کیا آپ کو یا گھر میں کسی کو پہلے بھی یہ ہوا ہے؟
  - **Roman Urdu**: Kya aap ko ya ghar mein kisi ko pehle bhi ye hua hai?
  - **پښتو (Pashto)**: ایا تاسو یا په کور کې بل چا ته مخکې هم دا شوي دي؟

### Gynecologist — ⚠️ NOT reviewed: these are samples, written without a doctor

**1.** (`gyn_last_period`)
  - **English**: When did your last period start?
  - **اردو (Urdu)**: آپ کی آخری ماہواری کب شروع ہوئی تھی؟
  - **Roman Urdu**: Aap ki aakhri mahwari kab shuru hui thi?
  - **پښتو (Pashto)**: ستاسو وروستۍ میاشتنۍ دوره کله پیل شوې وه؟

**2.** (`gyn_period_pattern`)
  - **English**: Are your periods regular, and how many days do they last?
  - **اردو (Urdu)**: کیا ماہواری باقاعدہ آتی ہے، اور کتنے دن رہتی ہے؟
  - **Roman Urdu**: Kya mahwari baqaida aati hai, aur kitne din rehti hai?
  - **پښتو (Pashto)**: ایا میاشتنۍ دوره مو منظمه ده، او څو ورځې دوام کوي؟

**3.** (`gyn_pregnant`)
  - **English**: Are you pregnant, or could you be?
  - **اردو (Urdu)**: کیا آپ حاملہ ہیں، یا ہو سکتی ہیں؟
  - **Roman Urdu**: Kya aap hamila hain, ya ho sakti hain?
  - **پښتو (Pashto)**: ایا تاسو امیندواره یاست، یا کېدای شي چې اوسئ؟

**4.** (`gyn_unusual_bleeding`)
  - **English**: Do you have any bleeding or discharge that is unusual for you?
  - **اردو (Urdu)**: کیا آپ کو خون یا پانی کا ایسا اخراج ہو رہا ہے جو عام طور پر نہیں ہوتا؟
  - **Roman Urdu**: Kya aap ko khoon ya pani ka aisa ikhraj ho raha hai jo aam tor par nahi hota?
  - **پښتو (Pashto)**: ایا داسې وینه یا اوبه درځي چې ستاسو لپاره غیر معمولي وي؟

**5.** (`gyn_past_pregnancies`)
  - **English**: How many times have you been pregnant, and were there any problems?
  - **اردو (Urdu)**: آپ کتنی بار حاملہ ہوئی ہیں، اور کیا کوئی مسئلہ ہوا تھا؟
  - **Roman Urdu**: Aap kitni baar hamila hui hain, aur kya koi masla hua tha?
  - **پښتو (Pashto)**: تاسو څو ځله امیندواره شوې یاست، او ایا کومه ستونزه وه؟

### Pediatrician — ⚠️ NOT reviewed: these are samples, written without a doctor

**1.** (`ped_age_weight`)
  - **English**: How old is the child, and what is their weight?
  - **اردو (Urdu)**: بچے کی عمر اور وزن کتنا ہے؟
  - **Roman Urdu**: Bachay ki umar aur wazan kitna hai?
  - **پښتو (Pashto)**: د ماشوم عمر او وزن څومره دی؟

**2.** (`ped_eating_drinking`)
  - **English**: Is the child eating and drinking as usual?
  - **اردو (Urdu)**: کیا بچہ معمول کے مطابق کھا پی رہا ہے؟
  - **Roman Urdu**: Kya bacha mamool ke mutabiq kha pi raha hai?
  - **پښتو (Pashto)**: ایا ماشوم د عادت په څېر خوراک او څښاک کوي؟

**3.** (`ped_urine`)
  - **English**: Is the child passing urine as usual?
  - **اردو (Urdu)**: کیا بچہ معمول کے مطابق پیشاب کر رہا ہے؟
  - **Roman Urdu**: Kya bacha mamool ke mutabiq peshab kar raha hai?
  - **پښتو (Pashto)**: ایا ماشوم د عادت په څېر تشې متیازې کوي؟

**4.** (`ped_vaccinations`)
  - **English**: Are the child's vaccinations up to date?
  - **اردو (Urdu)**: کیا بچے کے حفاظتی ٹیکے پورے لگے ہوئے ہیں؟
  - **Roman Urdu**: Kya bachay ke hifazati teekay poore lage hue hain?
  - **پښتو (Pashto)**: ایا د ماشوم واکسینونه پوره شوي دي؟

**5.** (`ped_sleepy_crying`)
  - **English**: Is the child more sleepy, or crying more, than usual?
  - **اردو (Urdu)**: کیا بچہ معمول سے زیادہ سو رہا ہے یا رو رہا ہے؟
  - **Roman Urdu**: Kya bacha mamool se zyada so raha hai ya ro raha hai?
  - **پښتو (Pashto)**: ایا ماشوم له معمول څخه ډېر ویده کیږي یا ژاړي؟

### Cardiologist — ⚠️ NOT reviewed: these are samples, written without a doctor

**1.** (`card_effort_or_rest`)
  - **English**: Does it come when you are active or when you are resting?
  - **اردو (Urdu)**: یہ تکلیف چلنے پھرنے یا کام کرنے پر ہوتی ہے یا آرام کے وقت؟
  - **Roman Urdu**: Ye takleef chalne phirne ya kaam karne par hoti hai ya aaram ke waqt?
  - **پښتو (Pashto)**: دا ستونزه د کار او حرکت پر مهال وي که د آرام پر مهال؟

**2.** (`card_breathless`)
  - **English**: Do you get out of breath when you walk or lie flat?
  - **اردو (Urdu)**: کیا چلنے یا سیدھا لیٹنے پر سانس پھولتا ہے؟
  - **Roman Urdu**: Kya chalne ya seedha letne par saans phoolta hai?
  - **پښتو (Pashto)**: ایا د تګ یا ستوني ستخ پرېوتو پر مهال مو ساه لنډیږي؟

**3.** (`card_heartbeat`)
  - **English**: Is your heartbeat fast or uneven?
  - **اردو (Urdu)**: کیا دل کی دھڑکن تیز یا بے ترتیب ہوتی ہے؟
  - **Roman Urdu**: Kya dil ki dharkan tez ya betarteeb hoti hai?
  - **پښتو (Pashto)**: ایا د زړه درزا مو تېزه یا بې نظمه وي؟

**4.** (`card_leg_swelling`)
  - **English**: Are your feet or legs swollen?
  - **اردو (Urdu)**: کیا پاؤں یا ٹانگوں میں سوجن ہے؟
  - **Roman Urdu**: Kya paon ya tangon mein sujan hai?
  - **پښتو (Pashto)**: ایا پښې یا لینګي مو پړسېدلي دي؟

**5.** (`card_family`)
  - **English**: Does anyone in your close family have heart problems?
  - **اردو (Urdu)**: کیا قریبی خاندان میں کسی کو دل کی تکلیف ہے؟
  - **Roman Urdu**: Kya qareebi khandan mein kisi ko dil ki takleef hai?
  - **پښتو (Pashto)**: ایا ستاسو په نږدې کورنۍ کې څوک د زړه ستونزه لري؟

### Dentist — ⚠️ NOT reviewed: these are samples, written without a doctor

**1.** (`dent_where`)
  - **English**: Which tooth or side of the mouth is it?
  - **اردو (Urdu)**: کون سا دانت ہے، یا منہ کی کس طرف ہے؟
  - **Roman Urdu**: Kaun sa daant hai, ya munh ki kis taraf hai?
  - **پښتو (Pashto)**: کوم غاښ دی، یا د خولې کوم اړخ دی؟

**2.** (`dent_hot_cold_biting`)
  - **English**: Does it hurt with hot, cold or sweet things, or when you bite?
  - **اردو (Urdu)**: کیا گرم، ٹھنڈی یا میٹھی چیز سے یا چبانے پر درد ہوتا ہے؟
  - **Roman Urdu**: Kya garam, thandi ya meethi cheez se ya chabane par dard hota hai?
  - **پښتو (Pashto)**: ایا له ګرم، سړو یا خوږو شیانو سره یا د ژوولو پر مهال درد کوي؟

**3.** (`dent_swelling`)
  - **English**: Is there any swelling in the gum or face?
  - **اردو (Urdu)**: کیا مسوڑھے یا چہرے پر سوجن ہے؟
  - **Roman Urdu**: Kya masoorhe ya chehre par sujan hai?
  - **پښتو (Pashto)**: ایا په اورۍ یا مخ کې پړسوب شته؟

**4.** (`dent_gums_bleed`)
  - **English**: Do your gums bleed?
  - **اردو (Urdu)**: کیا مسوڑھوں سے خون آتا ہے؟
  - **Roman Urdu**: Kya masoorhon se khoon aata hai?
  - **پښتو (Pashto)**: ایا له اوریو مو وینه راځي؟

**5.** (`dent_last_visit`)
  - **English**: When did you last see a dentist, and what was done?
  - **اردو (Urdu)**: آپ آخری بار دانتوں کے ڈاکٹر کے پاس کب گئے، اور کیا کام ہوا تھا؟
  - **Roman Urdu**: Aap aakhri baar daanton ke doctor ke paas kab gaye, aur kya kaam hua tha?
  - **پښتو (Pashto)**: وروستی ځل د غاښونو ډاکټر ته کله تللي یاست، او څه یې وکړل؟

### Neurologist — ⚠️ NOT reviewed: these are samples, written without a doctor

**1.** (`neuro_how_often`)
  - **English**: How often does it happen, and how long does it last each time?
  - **اردو (Urdu)**: یہ کتنی بار ہوتا ہے، اور ہر بار کتنی دیر رہتا ہے؟
  - **Roman Urdu**: Ye kitni baar hota hai, aur har baar kitni der rehta hai?
  - **پښتو (Pashto)**: دا څو ځله کیږي، او هر ځل څومره دوام کوي؟

**2.** (`neuro_weak_or_numb`)
  - **English**: Is any part of your body weak or numb? Which part?
  - **اردو (Urdu)**: کیا جسم کا کوئی حصہ کمزور یا سن ہے؟ کون سا حصہ؟
  - **Roman Urdu**: Kya jism ka koi hissa kamzor ya sun hai? Kaun sa hissa?
  - **پښتو (Pashto)**: ایا د بدن کومه برخه مو کمزورې یا بې حسه ده؟ کومه برخه؟

**3.** (`neuro_sight_speech_balance`)
  - **English**: Has your sight, speech or balance changed?
  - **اردو (Urdu)**: کیا نظر، بولنے یا توازن میں کوئی تبدیلی آئی ہے؟
  - **Roman Urdu**: Kya nazar, bolne ya tawazun mein koi tabdeeli aayi hai?
  - **پښتو (Pashto)**: ایا ستاسو په لید، خبرو یا توازن کې بدلون راغلی دی؟

**4.** (`neuro_fainted`)
  - **English**: Have you ever fainted?
  - **اردو (Urdu)**: کیا آپ کبھی بے ہوش ہوئے ہیں؟
  - **Roman Urdu**: Kya aap kabhi behosh hue hain?
  - **پښتو (Pashto)**: ایا کله بې هوښه شوي یاست؟

**5.** (`neuro_set_off_by`)
  - **English**: Does anything set it off?
  - **اردو (Urdu)**: کیا کسی خاص چیز سے یہ شروع ہوتا ہے؟
  - **Roman Urdu**: Kya kisi khaas cheez se ye shuru hota hai?
  - **پښتو (Pashto)**: ایا کوم ځانګړی شی یې پیلوي؟

### Gastroenterologist — ⚠️ NOT reviewed: these are samples, written without a doctor

**1.** (`gastro_where_eating`)
  - **English**: Where in the belly is it, and is it linked to eating?
  - **اردو (Urdu)**: پیٹ میں تکلیف کہاں ہے، اور کیا اس کا کھانے سے تعلق ہے؟
  - **Roman Urdu**: Pet mein takleef kahan hai, aur kya is ka khane se taalluq hai?
  - **پښتو (Pashto)**: په ګېډه کې ستونزه چېرته ده، او ایا له خوراک سره تړاو لري؟

**2.** (`gastro_nausea_vomiting`)
  - **English**: Do you have nausea or vomiting?
  - **اردو (Urdu)**: کیا متلی یا الٹی ہوتی ہے؟
  - **Roman Urdu**: Kya matli ya ulti hoti hai?
  - **پښتو (Pashto)**: ایا زړه بدوالی یا کانګې لرئ؟

**3.** (`gastro_stool_change`)
  - **English**: Have your stools changed?
  - **اردو (Urdu)**: کیا پاخانے میں کوئی تبدیلی آئی ہے؟
  - **Roman Urdu**: Kya pakhane mein koi tabdeeli aayi hai?
  - **پښتو (Pashto)**: ایا په ډکو متیازو کې مو بدلون راغلی دی؟

**4.** (`gastro_blood`)
  - **English**: Have you seen blood in your stools or vomit?
  - **اردو (Urdu)**: کیا پاخانے یا الٹی میں خون نظر آیا ہے؟
  - **Roman Urdu**: Kya pakhane ya ulti mein khoon nazar aaya hai?
  - **پښتو (Pashto)**: ایا په ډکو متیازو یا کانګو کې مو وینه لیدلې ده؟

**5.** (`gastro_weight_hunger`)
  - **English**: Have you lost weight, or do you feel less hungry?
  - **اردو (Urdu)**: کیا وزن کم ہوا ہے یا بھوک کم لگتی ہے؟
  - **Roman Urdu**: Kya wazan kam hua hai ya bhook kam lagti hai?
  - **پښتو (Pashto)**: ایا وزن مو کم شوی یا لوږه مو کمه شوې ده؟
## Report item labels

These labels appear in the pre-consultation report the doctor reads and in the patient's copy of the questions.

- **chief_complaint** (section A, kind: text)
  - **English**: Main complaint
  - **اردو (Urdu)**: بنیادی شکایت
  - **Roman Urdu**: Bunyadi shikayat
  - **پښتو (Pashto)**: اصلي شکایت
- **main_concern** (section A, kind: text)
  - **English**: Main concern
  - **اردو (Urdu)**: بنیادی مسئلہ
  - **Roman Urdu**: Bunyadi masla
  - **پښتو (Pashto)**: اصلي ستونزه
- **onset** (section B, kind: duration)
  - **English**: When it started
  - **اردو (Urdu)**: کب شروع ہوا
  - **Roman Urdu**: Kab shuru hua
  - **پښتو (Pashto)**: کله پیل شوه
- **duration** (section B, kind: duration)
  - **English**: How long it has lasted
  - **اردو (Urdu)**: کتنا عرصہ رہا
  - **Roman Urdu**: Kitna arsa raha
  - **پښتو (Pashto)**: څومره موده
- **course** (section C, kind: choice)
  - **English**: Getting better or worse
  - **اردو (Urdu)**: بہتر یا خراب ہو رہا ہے
  - **Roman Urdu**: Behtar ya kharab ho raha hai
  - **پښتو (Pashto)**: ښه یا بد کیږي
  Options:
  - better: en = Getting better / ur = بہتر ہو رہا ہے / roman_ur = Behtar ho raha hai / ps = ښه کیږي
  - same: en = Staying the same / ur = ویسا ہی ہے / roman_ur = Wesa hi hai / ps = همداسې دی
  - worse: en = Getting worse / ur = زیادہ خراب ہو رہا ہے / roman_ur = Zyada kharab ho raha hai / ps = بد کیږي
  - comes_and_goes: en = It comes and goes / ur = کبھی ٹھیک کبھی خراب / roman_ur = Kabhi theek kabhi kharab / ps = کله ښه کله بد
- **has_pain** (section C, kind: boolean)
  - **English**: Pain
  - **اردو (Urdu)**: درد
  - **Roman Urdu**: Dard
  - **پښتو (Pashto)**: درد
  Options:
  - yes: en = Yes / ur = ہاں / roman_ur = Haan / ps = هو
  - no: en = No / ur = نہیں / roman_ur = Nahi / ps = نه
- **severity** (section C, kind: scale)
  - **English**: Severity (0–10)
  - **اردو (Urdu)**: شدت (0–10)
  - **Roman Urdu**: Shadeed (0–10)
  - **پښتو (Pashto)**: سختوالی (۰–۱۰)
- **pain_location** (section C, kind: text)
  - **English**: Where it hurts
  - **اردو (Urdu)**: درد کہاں ہے
  - **Roman Urdu**: Dard kahan hai
  - **پښتو (Pashto)**: درد چیرته دی
- **associated_symptoms** (section C, kind: list)
  - **English**: Other symptoms
  - **اردو (Urdu)**: دیگر علامات
  - **Roman Urdu**: Doosri alamat
  - **پښتو (Pashto)**: نورې نښې
- **sleep_hours** (section C, kind: text)
  - **English**: Hours of sleep
  - **اردو (Urdu)**: نیند کے گھنٹے
  - **Roman Urdu**: Neend ke ghante
  - **پښتو (Pashto)**: د خوب ساعتونه
- **sleep_onset** (section C, kind: text)
  - **English**: Falling asleep
  - **اردو (Urdu)**: نیند آنا
  - **Roman Urdu**: Neend aana
  - **پښتو (Pashto)**: خوب ورتل
- **daytime_effect** (section C, kind: text)
  - **English**: Effect during the day
  - **اردو (Urdu)**: دن پر اثر
  - **Roman Urdu**: Din par asar
  - **پښتو (Pashto)**: په ورځ اثر
- **mood** (section C, kind: text)
  - **English**: Mood
  - **اردو (Urdu)**: مزاج
  - **Roman Urdu**: Mizaj
  - **پښتو (Pashto)**: خوی
- **anxiety** (section C, kind: text)
  - **English**: Worry or tension
  - **اردو (Urdu)**: بے چینی
  - **Roman Urdu**: Bechaini
  - **پښتو (Pashto)**: بې آرامي
- **appetite** (section C, kind: text)
  - **English**: Appetite
  - **اردو (Urdu)**: بھوک
  - **Roman Urdu**: Bhook
  - **پښتو (Pashto)**: خوراک
- **current_medicines** (section D, kind: list)
  - **English**: Current medicines
  - **اردو (Urdu)**: موجودہ دوائیں
  - **Roman Urdu**: Mojooda dawiyan
  - **پښتو (Pashto)**: اوسني درمل
- **allergies** (section D, kind: list)
  - **English**: Allergies
  - **اردو (Urdu)**: الرجی
  - **Roman Urdu**: Allergy
  - **پښتو (Pashto)**: الرجي
- **past_conditions** (section E, kind: list)
  - **English**: Past conditions
  - **اردو (Urdu)**: پہلی بیماریاں
  - **Roman Urdu**: Pehli bimariyan
  - **پښتو (Pashto)**: پخوانۍ ناروغۍ
- **prior_consultation** (section E, kind: text)
  - **English**: Previous consultation
  - **اردو (Urdu)**: پہلا مشورہ
  - **Roman Urdu**: Pehla mashwara
  - **پښتو (Pashto)**: پخوانی مشوره
- **prior_treatment** (section E, kind: text)
  - **English**: Previous treatment
  - **اردو (Urdu)**: پہلا علاج
  - **Roman Urdu**: Pehla ilaj
  - **پښتو (Pashto)**: پخوانۍ درملنه
- **change_since_last_visit** (section C, kind: text)
  - **English**: Change since last visit
  - **اردو (Urdu)**: پچھلی ملاقات سے تبدیلی
  - **Roman Urdu**: Pichli mulakat se tabdeeli
  - **پښتو (Pashto)**: د تیرې کتنې راهیسې بدلون
- **adherence** (section D, kind: text)
  - **English**: Taking medicines as advised
  - **اردو (Urdu)**: دوائیں باقاعدگی سے
  - **Roman Urdu**: Dawaiyan baqaidagi se
  - **پښتو (Pashto)**: درمل منظم
- **side_effects** (section D, kind: text)
  - **English**: Side effects
  - **اردو (Urdu)**: مضر اثرات
  - **Roman Urdu**: Muzir asraat
  - **پښتو (Pashto)**: نیمګړتیاوې
- **new_symptoms** (section C, kind: list)
  - **English**: New symptoms
  - **اردو (Urdu)**: نئی علامات
  - **Roman Urdu**: Nayi alamat
  - **پښتو (Pashto)**: نوې نښې
- **safety_thoughts** (section F, kind: text)
  - **English**: Safety
  - **اردو (Urdu)**: حفاظت
  - **Roman Urdu**: Hifazat
  - **پښتو (Pashto)**: خوندیتوب
- **additional_information** (section F, kind: text)
  - **English**: Anything else
  - **اردو (Urdu)**: کوئی اور بات
  - **Roman Urdu**: Koi aur baat
  - **پښتو (Pashto)**: بل څه
- **questions_for_doctor** (section F, kind: list)
  - **English**: Questions for the doctor
  - **اردو (Urdu)**: ڈاکٹر سے سوالات
  - **Roman Urdu**: Doctor se sawalat
  - **پښتو (Pashto)**: ډاکټر ته پوښتنې
- **own_1** (section C, kind: text)
  - **English**: The doctor's question
  - **اردو (Urdu)**: ڈاکٹر کا سوال
  - **Roman Urdu**: Doctor ka sawal
  - **پښتو (Pashto)**: د ډاکټر پوښتنه
- **own_2** (section C, kind: text)
  - **English**: The doctor's question
  - **اردو (Urdu)**: ڈاکٹر کا سوال
  - **Roman Urdu**: Doctor ka sawal
  - **پښتو (Pashto)**: د ډاکټر پوښتنه
- **own_3** (section C, kind: text)
  - **English**: The doctor's question
  - **اردو (Urdu)**: ڈاکٹر کا سوال
  - **Roman Urdu**: Doctor ka sawal
  - **پښتو (Pashto)**: د ډاکټر پوښتنه
- **own_4** (section C, kind: text)
  - **English**: The doctor's question
  - **اردو (Urdu)**: ڈاکٹر کا سوال
  - **Roman Urdu**: Doctor ka sawal
  - **پښتو (Pashto)**: د ډاکټر پوښتنه
- **own_5** (section C, kind: text)
  - **English**: The doctor's question
  - **اردو (Urdu)**: ڈاکٹر کا سوال
  - **Roman Urdu**: Doctor ka sawal
  - **پښتو (Pashto)**: د ډاکټر پوښتنه
## Report and emergency copy

**Diagnostic disclaimer**
  - **English**: This report is a summary of the answers the patient gave. It is not a diagnosis, prescription or treatment recommendation. The doctor must make an independent clinical assessment.
  - **اردو (Urdu)**: یہ رپورٹ مریض کے دیے گئے جوابات کا خلاصہ ہے۔ یہ تشخیص، نسخہ یا علاج کی تجویز نہیں ہے۔ ڈاکٹر کو خود آزاد طبی جائزہ لینا ہوگا۔
  - **Roman Urdu**: Ye report mareez ke diye gaye jawabat ka khulasa hai. Ye diagnosis, nuskha ya ilaj ki tajweez nahi hai. Doctor ko khud azad tibbi jaiza lena hoga.
  - **پښتو (Pashto)**: دا راپور د ناروغ د ورکړل شوو ځوابونو لنډیز دی. دا تشخیص، نسخه یا د درملنې وړاندیز نه دی. ډاکټر باید خپل خپلواک طبي ارزونه وکړي.

**Emergency instruction (severity: emergency)**
  - **English**: Based on what you told us, please do not wait for your appointment.
  - **اردو (Urdu)**: آپ کی بتائی ہوئی معلومات کی بنیاد پر، براہِ کرم اپنی ملاقات کا انتظار نہ کریں۔
  - **Roman Urdu**: Aap ki batayi hui maloomat ki bunyad par, baraye meharbani apni mulakat ka intezar na karein.
  - **پښتو (Pashto)**: د هغه څه پر بنسټ چې موږ ته مو وویل، مهرباني وکړئ د خپلې کتنې انتظار مه کوئ.

**Urgent instruction (severity: urgent)**
  - **English**: Your answers suggest you should be seen quickly. Contact the clinic today, and use emergency services if you feel worse.
  - **اردو (Urdu)**: آپ کے جوابات بتاتے ہیں کہ جلد معائنہ ضروری ہے۔ آج کلینک سے رابطہ کریں، اور اگر حالت بگڑے تو ایمرجنسی خدمات لیں۔
  - **Roman Urdu**: Aap ke jawabat batate hain ke jald muaina zaroori hai. Aaj clinic se rabta karein, aur agar halat bigre to emergency services lein.
  - **پښتو (Pashto)**: ستاسو ځوابونه ښیي چې ژر معاینه اړینه ده. نن ورځ له کلینیک سره اړیکه ونیسئ، او که حالت خراب شو بیړنیو خدماتو ته مراجعه وکړئ.

**Not provided**
  - **English**: Not provided
  - **اردو (Urdu)**: فراہم نہیں کیا گیا
  - **Roman Urdu**: Faraham nahi kiya gaya
  - **پښتو (Pashto)**: نه دی ورکړل شوې

**Unverified note**
  - **English**: Not confirmed against the patient's own words — read the transcript.
  - **اردو (Urdu)**: مریض کے اپنے الفاظ سے تصدیق نہیں ہوئی — ٹرانسکرپٹ دیکھیں۔
  - **Roman Urdu**: Mareez ke apne alfaz se tasdeeq nahi hui — transcript dekhein.
  - **پښتو (Pashto)**: د ناروغ د خپلو الفاظو سره تایید نه شوه — ټرانسکرپټ وګورئ.

**Refusal to answer diagnosis/medicine questions**
  - **English**: I cannot suggest a diagnosis or a medicine. The doctor will decide that during your consultation.
  - **اردو (Urdu)**: میں تشخیص یا دوا تجویز نہیں کر سکتا۔ یہ فیصلہ آپ کے مشورے کے دوران ڈاکٹر کریں گے۔
  - **Roman Urdu**: Main diagnosis ya dawa tajweez nahi kar sakta. Ye faisla aap ke mashware ke doran doctor karenge.
  - **پښتو (Pashto)**: زه نشم کولای تشخیص یا درمل وړاندیز کړم. دا پریکړه به ستاسو د مشورې پر مهال ډاکټر وکړي.
## Names a doctor's own question must not use

A question that names one of these is refused, in the language it is written in. ⚠️ NOT reviewed. Please check each name as a native speaker: is it right, is a common one missing, and does any of them also mean something harmless?

| English | Urdu | Roman Urdu | Pashto |
| --- | --- | --- | --- |
| cancer | کینسر, سرطان | kansar, kensar, sartan, saratan | سرطان, کینسر, کانسر |
| diabetes, diabetic | شوگر, ذیابیطس, ذیابطیس, ذیابطس | sugar, shugar, shoogar, ziabetes, ziabetus, ziabitis, zayabetes | شوګر, شکر ناروغي, شکرې ناروغي, شکرو ناروغي, شکر رنځ, شکرې رنځ, شکر مرض, شکرې مرض, ډیابېټس, ډایابېټس, دیابت, دیابیت |
| typhoid | ٹائیفائیڈ, ٹائیفائڈ, میعادی بخار, معیادی بخار | taifaid, taifoid, tifaid, tifoid, miyadi bukhar, miadi bukhar | محرقه, محرقې, ټایفایډ, تیفوید |
| malaria | ملیریا | maleria, maleriya, malariya | ملاریا, ملیریا |
| dengue | ڈینگی, ڈینگو | dengi bukhar, dengy, dengu | ډینګي, ډینګو, ډېنګي, ډنګي |
| tuberculosis | ٹی بی, تپ دق | t b, tap e diq, tape diq, tap diq | ټي بي, نری رنځ, نري رنځ, توبرکلوز |
| hepatitis | ہیپاٹائٹس, ہیپاٹائیٹس, یرقان | hepatites, hepatitus, hepatits, yarqan, yarkan, yerqan | هیپاټایټس, هیپاتیت, یرقان |
| covid | کووڈ, کوویڈ, کورونا, کرونا | corona, karona, korona | کووېډ, کوویډ, کووید, کرونا, کورونا |
| pneumonia | نمونیا, نمونیہ, نمونیے | namonia, namoniya, nimonia, nimoniya, numonia | نمونیا, نمونیه, سینه بغل ناروغي |
| bronchitis | برونکائٹس, برانکائٹس | bronkaitis, bronkitis | برونشیت, برونکایټس, برانکایټس |
| asthma | دمہ, دمے, استھما, ایستھما | dama, dame ki, damay, astma, asthama | استما, ازما |
| heart attack, myocardial infarction | دل کا دورہ, دل کے دورے, دل کے دورہ, ہارٹ اٹیک | dil ka daura, dil ka dora, dil ke daure, dil ke dore, hart attack | زړه حمله, زړه حملې, قلبي حمله, زړه دوره, هارټ اټیک |
| stroke | فالج, اسٹروک, سٹروک | falij, falig, falaj | فالج, ګوزڼ, سکته, سټروک |
| migraine | مائیگرین, میگرین, درد شقیقہ, شقیقہ | migrane, migrain, maigrain, shaqiqa | مایګرین, میګرین, میګرېن |
| depression, depressed | ڈپریشن, ڈیپریشن | dipreshan, depreshan, dipression | ډپرېشن, ډیپرېشن, ژور خپګان |
| anxiety disorder | اینگزائٹی ڈس آرڈر, اینزائٹی ڈس آرڈر | anxiety ki bimari, anxiety ka marz | اضطراب ناروغي, انزایټي ډس آرډر |
| bipolar | بائی پولر, بائپولر | bai polar, baipolar | بای پولر, بایپولر, دوه قطبي |
| schizophrenia | شیزوفرینیا, شیزوفرنیا | shizophrenia, shizofrenia, schizofrenia | شیزوفرینیا, شیزوفرنیا, شیزوفرني |
| epilepsy | مرگی | mirgi, mirgee, mirghi | میرګي, اپیلپسي, ایپیلیپسي |
| kidney failure | گردے فیل, گردہ فیل, گردوں کی ناکامی | gurde fail, gurday fail, gurda fail | پښتورګي فیل, پښتورګو ناکامي, بډوډي فیل |
| liver failure | جگر فیل, جگر کی ناکامی | jigar fail, jigar ka fail | ځیګر فیل, ځیګر ناکامي, ینې ناکامي |
| anemia, anaemia | خون کی کمی, انیمیا, اینیمیا | khoon ki kami, khun ki kami, animia | وینې کموالی, وینې کمښت, کم خوني, کمخوني, انیمیا |
| thyroid | تھائیرائیڈ, تھائیرائڈ, تھائی رائیڈ | thairaid, thairoid, thyraid, tyroid | تایرایډ, تایروید, تیرویید, تهایرایډ |
| ulcer | السر, معدے کا زخم | alsar, ulsar | السر, معدې زخم, معدې ټپ |
| appendicitis | اپینڈیسائٹس, اپینڈسائٹس | apendicitis, appendisitis, apendisitis | اپنډیسایټس, اپینډیسایټس, اپاندیسیت |
| infection | انفیکشن | infekshan, infekshun, infaction | انفیکشن, عفونت, انتان |
| paracetamol | پیراسیٹامول, پیراسٹامول, پیراسیٹمول | parasitamol, paracitamol, perasitamol | پاراسیټامول, پیراسیټامول, پراسیټامول |
| panadol | پیناڈول, پینا ڈول, پیناڈال | penadol, pinadol, panadole | پیناډول, پناډول |
| calpol | کالپول, کیلپول | kalpol, kelpol | کالپول, کلپول |
| ibuprofen | آئبوپروفین, آئی بوپروفین, ایبوپروفین | ibuprofin, aibuprofen, ibrufen | ایبوپروفین, ایبوپروفن |
| brufen | بروفین, بروفن | brufin, brofen, bruffin | بروفین, بروفن |
| aspirin | اسپرین, ایسپرین | asprin, aspreen | اسپرین, اسپېرین |
| disprin | ڈسپرین, ڈسپرن | dispreen, desprin | ډسپرین, ډیسپرین |
| amoxicillin | اموکسیسلین, ایموکسیسلین, اموکسی سلین | amoxicilin, amoxilin, amoksicilin | اموکسیسیلین, اموکسیسلین |
| augmentin | آگمینٹن, آگمنٹن, اوگمینٹن | agmentin, ogmentin | اګمنټین, اوګمنټین, اګمینټن |
| azithromycin | ازیتھرومائسین, ایزیتھرومائسین, ازتھرومائسین | azithromicin, azitromycin | ازیترومایسین, ازیترومایسن |
| ciprofloxacin | سپروفلوکساسین, سیپروفلوکساسین | ciprofloxacine, siprofloxacin | سیپروفلوکساسین, سپروفلوکساسین |
| metformin | میٹفارمن, میٹفورمن, میٹفارمین | metfarmin, metformine | میټفارمین, میټفورمین, میتفورمین |
| insulin | انسولین, انسولن | insolin, insuleen | انسولین, انسولن |
| omeprazole | اومیپرازول, اومپرازول | omeprazol, omiprazole | اومیپرازول, امیپرازول |
| cetirizine | سیٹیریزین, سیٹریزین | cetrizine, setirizine, citrizine | سیټیریزین, سیتیریزین |
| loratadine | لوراٹاڈین, لوراٹیڈین | loratadin, loretadine | لوراټاډین, لوراتادین |
| prednisolone | پریڈنیسولون, پریڈنیسولان | prednisolon, pridnisolone | پریډنیسولون, پردنیزولون |
| diazepam | ڈائزیپام, ڈایازیپام | diazipam, daizepam | ډیازیپام, ډایازیپام, دیازپام |
| sertraline | سرٹرالین, سرٹرلین | sertralin, sartraline | سرټرالین, سرترالین |
| fluoxetine | فلوکسیٹین, فلواوکسیٹین | fluoxetin, floxetine | فلوکسیټین, فلوکستین |
| risperidone | رسپیریڈون, رسپریڈون | risperidon, resperidone | ریسپیریډون, ریسپریدون |
| antibiotic | اینٹی بائیوٹک, اینٹی بایوٹک, انٹی بائیوٹک, اینٹی بائیوٹکس | anti biotic, antibaiotic, antibiotik | انټي بیوټیک, انټي بایوټیک, انټي بیوټیکونه, انتي بیوتیک |
| painkiller | درد کش, پین کلر | pain killer, dard kush, dard kash | درد ضد, درد کموونکي, پین کلر |
## Report sections

- **A**: en = Main complaint / ur = بنیادی شکایت / roman_ur = Bunyadi shikayat / ps = اصلي شکایت
- **B**: en = Duration / ur = دورانیہ / roman_ur = Duration / ps = موده
- **C**: en = Details reported by the patient / ur = مریض کی بتائی ہوئی تفصیلات / roman_ur = Mareez ki batayi hui tafseelat / ps = د ناروغ لخوا ورکړل شوې تفصیلات
- **D**: en = Current medicines / ur = موجودہ دوائیں / roman_ur = Mojooda dawiyan / ps = اوسني درمل
- **E**: en = Previous consultation or treatment / ur = پہلے کا مشورہ یا علاج / roman_ur = Pehle ka mashwara ya ilaj / ps = پخوانی مشوره یا درملنه
- **F**: en = Additional information / ur = اضافی معلومات / roman_ur = Izafi maloomat / ps = اضافي معلومات
- **G**: en = Not provided / ur = فراہم نہیں کیا گیا / roman_ur = Faraham nahi kiya gaya / ps = نه دی ورکړل شوې
## Interface copy (consent, intake, visits and records)

**navHome** — ⚠️ NOT reviewed
  - **English**: Home
  - **اردو (Urdu)**: ہوم
  - **Roman Urdu**: Home
  - **پښتو (Pashto)**: کور

**pageNotFound** — ⚠️ NOT reviewed
  - **English**: This page could not be found.
  - **اردو (Urdu)**: یہ صفحہ نہیں ملا۔
  - **Roman Urdu**: Ye safha nahi mila.
  - **پښتو (Pashto)**: دا پاڼه ونه موندل شوه.

**tryAgain** — ⚠️ NOT reviewed
  - **English**: Try again
  - **اردو (Urdu)**: دوبارہ کوشش کریں
  - **Roman Urdu**: Dobara koshish karein
  - **پښتو (Pashto)**: بیا هڅه وکړئ

**navDoctors** — ⚠️ NOT reviewed
  - **English**: Find doctors
  - **اردو (Urdu)**: ڈاکٹر تلاش کریں
  - **Roman Urdu**: Doctor dhoondein
  - **پښتو (Pashto)**: ډاکټر ومومئ

**navAppointments** — ⚠️ NOT reviewed
  - **English**: Appointments
  - **اردو (Urdu)**: اپائنٹمنٹس
  - **Roman Urdu**: Appointments
  - **پښتو (Pashto)**: لیدنې

**navRecords** — ⚠️ NOT reviewed
  - **English**: Health records
  - **اردو (Urdu)**: طبی ریکارڈ
  - **Roman Urdu**: Tibbi record
  - **پښتو (Pashto)**: روغتیايي ریکارډ

**navProfile** — ⚠️ NOT reviewed
  - **English**: My profile
  - **اردو (Urdu)**: میرا پروفائل
  - **Roman Urdu**: Mera profile
  - **پښتو (Pashto)**: زما پروفایل

**menu** — ⚠️ NOT reviewed
  - **English**: Menu
  - **اردو (Urdu)**: مینو
  - **Roman Urdu**: Menu
  - **پښتو (Pashto)**: مینو

**language** — ⚠️ NOT reviewed
  - **English**: Language
  - **اردو (Urdu)**: زبان
  - **Roman Urdu**: Zaban
  - **پښتو (Pashto)**: ژبه

**notifications** — ⚠️ NOT reviewed
  - **English**: Notifications
  - **اردو (Urdu)**: اطلاعات
  - **Roman Urdu**: Notifications
  - **پښتو (Pashto)**: خبرتیاوې

**noNotifications** — ⚠️ NOT reviewed
  - **English**: Nothing new yet.
  - **اردو (Urdu)**: ابھی کوئی نئی اطلاع نہیں۔
  - **Roman Urdu**: Abhi koi nayi itlaa nahi.
  - **پښتو (Pashto)**: تر اوسه نوی خبر نشته.

**account** — ⚠️ NOT reviewed
  - **English**: Account
  - **اردو (Urdu)**: اکاؤنٹ
  - **Roman Urdu**: Account
  - **پښتو (Pashto)**: حساب

**darkMode** — ⚠️ NOT reviewed
  - **English**: Dark mode
  - **اردو (Urdu)**: ڈارک موڈ
  - **Roman Urdu**: Dark mode
  - **پښتو (Pashto)**: تیاره بڼه

**lightMode** — ⚠️ NOT reviewed
  - **English**: Light mode
  - **اردو (Urdu)**: لائٹ موڈ
  - **Roman Urdu**: Light mode
  - **پښتو (Pashto)**: روښانه بڼه

**signIn** — ⚠️ NOT reviewed
  - **English**: Sign in
  - **اردو (Urdu)**: سائن ان
  - **Roman Urdu**: Sign in
  - **پښتو (Pashto)**: ننوتل

**signOut** — ⚠️ NOT reviewed
  - **English**: Sign out
  - **اردو (Urdu)**: لاگ آؤٹ
  - **Roman Urdu**: Sign out
  - **پښتو (Pashto)**: وتل

**register** — ⚠️ NOT reviewed
  - **English**: Create account
  - **اردو (Urdu)**: اکاؤنٹ بنائیں
  - **Roman Urdu**: Account banayein
  - **پښتو (Pashto)**: حساب جوړ کړئ

**joinDoctor** — ⚠️ NOT reviewed
  - **English**: Join as doctor
  - **اردو (Urdu)**: بطور ڈاکٹر شامل ہوں
  - **Roman Urdu**: Bator doctor shamil hon
  - **پښتو (Pashto)**: د ډاکټر په توګه شامل شئ

**close** — ⚠️ NOT reviewed
  - **English**: Close
  - **اردو (Urdu)**: بند کریں
  - **Roman Urdu**: Band karein
  - **پښتو (Pashto)**: تړل

**notEmergencyService** — ⚠️ NOT reviewed
  - **English**: Shifa Flow is not an emergency service.
  - **اردو (Urdu)**: Shifa Flow ہنگامی سروس نہیں ہے۔
  - **Roman Urdu**: Shifa Flow emergency service nahi hai.
  - **پښتو (Pashto)**: Shifa Flow بیړنی خدمت نه دی.

**demoBanner** — ⚠️ NOT reviewed
  - **English**: Demo mode: every patient, doctor and record on this site is fictional. Do not enter real health information. Bookings here are not real consultations.
  - **اردو (Urdu)**: ڈیمو موڈ: اس سائٹ پر موجود تمام مریض، ڈاکٹر اور ریکارڈ فرضی ہیں۔ اپنی اصل صحت کی معلومات درج نہ کریں۔ یہاں کی بکنگز حقیقی مشورے نہیں ہیں۔
  - **Roman Urdu**: Demo mode: is site par tamam mareez, doctor aur record farzi hain. Apni asal sehat ki maloomat darj na karein. Yahan ki bookings asal mashware nahi hain.
  - **پښتو (Pashto)**: ډیمو حالت: پدې سایټ کې ټول ناروغان، ډاکټران او ریکارډونه فرضي دي. خپل رښتینې روغتیایي معلومات مه ورکوئ. دلته بکنګونه رښتینې مشورې نه دي.

**heroTitle** — ⚠️ NOT reviewed
  - **English**: Find the right doctor,
  - **اردو (Urdu)**: صحیح ڈاکٹر تلاش کریں،
  - **Roman Urdu**: Sahi doctor dhoondein,
  - **پښتو (Pashto)**: مناسب ډاکټر ومومئ،

**heroAccent** — ⚠️ NOT reviewed
  - **English**: right now.
  - **اردو (Urdu)**: ابھی۔
  - **Roman Urdu**: abhi.
  - **پښتو (Pashto)**: همدا اوس.

**heroLead** — ⚠️ NOT reviewed
  - **English**: Book a video consultation with a verified doctor in Pakistan.
  - **اردو (Urdu)**: پاکستان میں تصدیق شدہ ڈاکٹر سے ویڈیو مشاورت بک کریں۔
  - **Roman Urdu**: Pakistan mein tasdeeq shuda doctor se video mashwara book karein.
  - **پښتو (Pashto)**: په پاکستان کې له تایید شوي ډاکټر سره د ویډیويي مشورې وخت ونیسئ.

**verifiedDoctors** — ⚠️ NOT reviewed
  - **English**: Verified doctors
  - **اردو (Urdu)**: تصدیق شدہ ڈاکٹر
  - **Roman Urdu**: Tasdeeq shuda doctor
  - **پښتو (Pashto)**: تایید شوي ډاکټران

**searchPlaceholder** — ⚠️ NOT reviewed
  - **English**: Doctor or specialty
  - **اردو (Urdu)**: ڈاکٹر یا شعبہ
  - **Roman Urdu**: Doctor ya shoba
  - **پښتو (Pashto)**: ډاکټر یا څانګه

**search** — ⚠️ NOT reviewed
  - **English**: Search
  - **اردو (Urdu)**: تلاش
  - **Roman Urdu**: Talash
  - **پښتو (Pashto)**: لټون

**allCities** — ⚠️ NOT reviewed
  - **English**: All cities
  - **اردو (Urdu)**: تمام شہر
  - **Roman Urdu**: Tamam shehar
  - **پښتو (Pashto)**: ټول ښارونه

**popular** — ⚠️ NOT reviewed
  - **English**: Popular
  - **اردو (Urdu)**: مقبول
  - **Roman Urdu**: Maqbool
  - **پښتو (Pashto)**: مشهور

**serviceVideo** — ⚠️ NOT reviewed
  - **English**: Video consultation
  - **اردو (Urdu)**: ویڈیو مشاورت
  - **Roman Urdu**: Video mashwara
  - **پښتو (Pashto)**: ویډیويي مشوره

**serviceVideoLead** — ⚠️ NOT reviewed
  - **English**: Meet a doctor online
  - **اردو (Urdu)**: گھر سے ڈاکٹر سے ملیں
  - **Roman Urdu**: Ghar se doctor se milein
  - **پښتو (Pashto)**: له ډاکټر سره آنلاین وګورئ

**serviceVideoAction** — ⚠️ NOT reviewed
  - **English**: Book now
  - **اردو (Urdu)**: ابھی بک کریں
  - **Roman Urdu**: Abhi book karein
  - **پښتو (Pashto)**: وخت ونیسئ

**serviceIntake** — ⚠️ NOT reviewed
  - **English**: Tell us your problem
  - **اردو (Urdu)**: اپنا مسئلہ بتائیں
  - **Roman Urdu**: Apna masla batayein
  - **پښتو (Pashto)**: خپله ستونزه ووایاست

**serviceIntakeLead** — ⚠️ NOT reviewed
  - **English**: So your doctor is ready before you talk
  - **اردو (Urdu)**: تاکہ ڈاکٹر بات سے پہلے تیار ہو
  - **Roman Urdu**: Taake doctor baat se pehle tayyar ho
  - **پښتو (Pashto)**: ترڅو ډاکټر له خبرو مخکې چمتو وي

**serviceIntakeAction** — ⚠️ NOT reviewed
  - **English**: Start now
  - **اردو (Urdu)**: ابھی شروع کریں
  - **Roman Urdu**: Abhi shuru karein
  - **پښتو (Pashto)**: اوس پیل کړئ

**serviceRecordsLead** — ⚠️ NOT reviewed
  - **English**: Reports and prescriptions
  - **اردو (Urdu)**: رپورٹس اور نسخے
  - **Roman Urdu**: Reports aur nuskhe
  - **پښتو (Pashto)**: راپورونه او نسخې

**serviceRecordsAction** — ⚠️ NOT reviewed
  - **English**: View records
  - **اردو (Urdu)**: ریکارڈ دیکھیں
  - **Roman Urdu**: Record dekhein
  - **پښتو (Pashto)**: ریکارډ وګورئ

**browseSpecialty** — ⚠️ NOT reviewed
  - **English**: Find a doctor by type
  - **اردو (Urdu)**: ڈاکٹر کی قسم سے تلاش کریں
  - **Roman Urdu**: Doctor ki qism se dhoondein
  - **پښتو (Pashto)**: د ډاکټر د ډول له مخې لټون

**doctorsOnline** — ⚠️ NOT reviewed
  - **English**: Doctors available online
  - **اردو (Urdu)**: آن لائن دستیاب ڈاکٹر
  - **Roman Urdu**: Online dastyab doctor
  - **پښتو (Pashto)**: آنلاین ډاکټران

**viewAll** — ⚠️ NOT reviewed
  - **English**: View all
  - **اردو (Urdu)**: سب دیکھیں
  - **Roman Urdu**: Sab dekhein
  - **پښتو (Pashto)**: ټول وګورئ

**directoryLead** — ⚠️ NOT reviewed
  - **English**: Choose a verified doctor for a video consultation. All times are Pakistan time.
  - **اردو (Urdu)**: ویڈیو مشاورت کے لیے تصدیق شدہ ڈاکٹر منتخب کریں۔ تمام اوقات پاکستانی وقت کے مطابق ہیں۔
  - **Roman Urdu**: Video mashware ke liye tasdeeq shuda doctor chunein. Tamam auqaat Pakistan time ke mutabiq hain.
  - **پښتو (Pashto)**: د ویډیويي مشورې لپاره تایید شوی ډاکټر وټاکئ. ټول وختونه د پاکستان پر وخت دي.

**allGenders** — ⚠️ NOT reviewed
  - **English**: All genders
  - **اردو (Urdu)**: مرد اور خواتین
  - **Roman Urdu**: Mard aur khawateen
  - **پښتو (Pashto)**: ټول

**femaleDoctors** — ⚠️ NOT reviewed
  - **English**: Female doctors
  - **اردو (Urdu)**: خواتین ڈاکٹر
  - **Roman Urdu**: Khawateen doctor
  - **پښتو (Pashto)**: ښځینه ډاکټرانې

**maleDoctors** — ⚠️ NOT reviewed
  - **English**: Male doctors
  - **اردو (Urdu)**: مرد ڈاکٹر
  - **Roman Urdu**: Mard doctor
  - **پښتو (Pashto)**: نارینه ډاکټران

**allSpecialties** — ⚠️ NOT reviewed
  - **English**: All types of doctor
  - **اردو (Urdu)**: ڈاکٹروں کی تمام اقسام
  - **Roman Urdu**: Doctoron ki tamam aqsaam
  - **پښتو (Pashto)**: د ډاکټرانو ټول ډولونه

**noDoctors** — ⚠️ NOT reviewed
  - **English**: No doctors match this search
  - **اردو (Urdu)**: اس تلاش میں کوئی ڈاکٹر نہیں ملا
  - **Roman Urdu**: Is talash mein koi doctor nahi mila
  - **پښتو (Pashto)**: دې لټون ته ډاکټر ونه موندل شو

**showAllDoctors** — ⚠️ NOT reviewed
  - **English**: Show all doctors
  - **اردو (Urdu)**: تمام ڈاکٹر دکھائیں
  - **Roman Urdu**: Tamam doctor dikhayein
  - **پښتو (Pashto)**: ټول ډاکټران وښایئ

**yearsExperience** — ⚠️ NOT reviewed
  - **English**: years experience
  - **اردو (Urdu)**: سال کا تجربہ
  - **Roman Urdu**: saal ka tajurba
  - **پښتو (Pashto)**: کاله تجربه

**viewProfile** — ⚠️ NOT reviewed
  - **English**: Profile
  - **اردو (Urdu)**: پروفائل
  - **Roman Urdu**: Profile
  - **پښتو (Pashto)**: پروفایل

**doctorProfile** — ⚠️ NOT reviewed
  - **English**: Doctor profile
  - **اردو (Urdu)**: ڈاکٹر کا پروفائل
  - **Roman Urdu**: Doctor ka profile
  - **پښتو (Pashto)**: د ډاکټر پروفایل

**verified** — ⚠️ NOT reviewed
  - **English**: Verified
  - **اردو (Urdu)**: تصدیق شدہ
  - **Roman Urdu**: Tasdeeq shuda
  - **پښتو (Pashto)**: تایید شوی

**qualifications** — ⚠️ NOT reviewed
  - **English**: Degrees and training
  - **اردو (Urdu)**: ڈگریاں اور تربیت
  - **Roman Urdu**: Degrian aur tarbiyat
  - **پښتو (Pashto)**: ډګرۍ او روزنه

**experience** — ⚠️ NOT reviewed
  - **English**: Experience
  - **اردو (Urdu)**: تجربہ
  - **Roman Urdu**: Tajurba
  - **پښتو (Pashto)**: تجربه

**languagesSpoken** — ⚠️ NOT reviewed
  - **English**: Languages
  - **اردو (Urdu)**: زبانیں
  - **Roman Urdu**: Zabanein
  - **پښتو (Pashto)**: ژبې

**registrationNumber** — ⚠️ NOT reviewed
  - **English**: Licence number
  - **اردو (Urdu)**: لائسنس نمبر
  - **Roman Urdu**: Licence number
  - **پښتو (Pashto)**: د جواز شمېره

**bookVisit** — ⚠️ NOT reviewed
  - **English**: Book a visit
  - **اردو (Urdu)**: وقت لیں
  - **Roman Urdu**: Waqt lein
  - **پښتو (Pashto)**: وخت ونیسئ

**noOpenTimes** — ⚠️ NOT reviewed
  - **English**: No open times
  - **اردو (Urdu)**: کوئی خالی وقت نہیں
  - **Roman Urdu**: Koi khali waqt nahi
  - **پښتو (Pashto)**: خالي وخت نشته

**today** — ⚠️ NOT reviewed
  - **English**: Today
  - **اردو (Urdu)**: آج
  - **Roman Urdu**: Aaj
  - **پښتو (Pashto)**: نن

**tomorrow** — ⚠️ NOT reviewed
  - **English**: Tomorrow
  - **اردو (Urdu)**: کل
  - **Roman Urdu**: Kal
  - **پښتو (Pashto)**: سبا

**chooseTime** — ⚠️ NOT reviewed
  - **English**: Choose a time
  - **اردو (Urdu)**: وقت منتخب کریں
  - **Roman Urdu**: Waqt chunein
  - **پښتو (Pashto)**: وخت وټاکئ

**pakistanTime** — ⚠️ NOT reviewed
  - **English**: Pakistan time
  - **اردو (Urdu)**: پاکستانی وقت
  - **Roman Urdu**: Pakistan time
  - **پښتو (Pashto)**: د پاکستان وخت

**callOpensAt** — ⚠️ NOT reviewed
  - **English**: The call opens at {time}, Pakistan time.
  - **اردو (Urdu)**: کال {time} پر کھلے گی، پاکستانی وقت۔
  - **Roman Urdu**: Call {time} par khulegi, Pakistan ka waqt.
  - **پښتو (Pashto)**: کال به په {time} خلاص شي، د پاکستان وخت.

**earlier** — ⚠️ NOT reviewed
  - **English**: Earlier
  - **اردو (Urdu)**: پہلے
  - **Roman Urdu**: Pehle
  - **پښتو (Pashto)**: مخکې

**later** — ⚠️ NOT reviewed
  - **English**: Later
  - **اردو (Urdu)**: بعد میں
  - **Roman Urdu**: Baad mein
  - **پښتو (Pashto)**: وروسته

**confirmBooking** — ⚠️ NOT reviewed
  - **English**: Confirm booking
  - **اردو (Urdu)**: بکنگ کی تصدیق کریں
  - **Roman Urdu**: Booking confirm karein
  - **پښتو (Pashto)**: بکینګ تایید کړئ

**confirmNewTime** — ⚠️ NOT reviewed
  - **English**: Confirm new time
  - **اردو (Urdu)**: نئے وقت کی تصدیق کریں
  - **Roman Urdu**: Naya waqt confirm karein
  - **پښتو (Pashto)**: نوی وخت تایید کړئ

**booked** — ⚠️ NOT reviewed
  - **English**: Your appointment is booked.
  - **اردو (Urdu)**: آپ کا وقت بک ہو گیا ہے۔
  - **Roman Urdu**: Aap ka waqt book ho gaya hai.
  - **پښتو (Pashto)**: ستاسو وخت ونیول شو.

**onlyPatientsBook** — ⚠️ NOT reviewed
  - **English**: Only patients can book a visit.
  - **اردو (Urdu)**: صرف مریض اپائنٹمنٹ بک کر سکتے ہیں۔
  - **Roman Urdu**: Sirf mareez appointment book kar sakte hain.
  - **پښتو (Pashto)**: یوازې ناروغان لیدنه نیولای شي.

**signInToBook** — ⚠️ NOT reviewed
  - **English**: Sign in to book
  - **اردو (Urdu)**: بک کرنے کے لیے سائن ان کریں
  - **Roman Urdu**: Book karne ke liye sign in karein
  - **پښتو (Pashto)**: د وخت نیولو لپاره ننوځئ

**intakeTitle** — ⚠️ NOT reviewed
  - **English**: Tell us your problem
  - **اردو (Urdu)**: اپنا مسئلہ بتائیں
  - **Roman Urdu**: Apna masla batayein
  - **پښتو (Pashto)**: خپله ستونزه ووایاست

**intakeLead** — ⚠️ NOT reviewed
  - **English**: Tell us what is wrong in your own words. You can read and change everything before it goes to your doctor. This does not tell you what illness you have or what medicine to take.
  - **اردو (Urdu)**: اپنے الفاظ میں بتائیں کہ کیا مسئلہ ہے۔ ڈاکٹر کو جانے سے پہلے آپ سب کچھ پڑھ اور بدل سکتے ہیں۔ یہ نہیں بتاتا کہ آپ کو کیا بیماری ہے یا کون سی دوا لینی ہے۔
  - **Roman Urdu**: Apne alfaz mein batayein ke kya masla hai. Doctor ko jaane se pehle aap sab kuch parh aur badal sakte hain. Ye nahi batata ke aap ko kya bimari hai ya kaun si dawa leni hai.
  - **پښتو (Pashto)**: په خپلو ټکو ووایاست چې څه ستونزه ده. ډاکټر ته له تللو مخکې هر څه لوستلی او بدلولی شئ. دا نه وايي چې تاسو کومه ناروغي لرئ یا کوم درمل واخلئ.

**stepWords** — ⚠️ NOT reviewed
  - **English**: Your problem
  - **اردو (Urdu)**: آپ کا مسئلہ
  - **Roman Urdu**: Aap ka masla
  - **پښتو (Pashto)**: ستاسو ستونزه

**stepQuestions** — ⚠️ NOT reviewed
  - **English**: Questions
  - **اردو (Urdu)**: سوالات
  - **Roman Urdu**: Sawalat
  - **پښتو (Pashto)**: پوښتنې

**stepCheck** — ⚠️ NOT reviewed
  - **English**: Check and approve
  - **اردو (Urdu)**: دیکھیں اور منظور کریں
  - **Roman Urdu**: Dekhein aur manzoor karein
  - **پښتو (Pashto)**: وګورئ او تایید یې کړئ

**ownWords** — ⚠️ NOT reviewed
  - **English**: In your own words
  - **اردو (Urdu)**: اپنے الفاظ میں
  - **Roman Urdu**: Apne alfaz mein
  - **پښتو (Pashto)**: په خپلو ټکو کې

**questionsTitle** — ⚠️ NOT reviewed
  - **English**: A few short questions
  - **اردو (Urdu)**: چند مختصر سوالات
  - **Roman Urdu**: Chand mukhtasar sawalat
  - **پښتو (Pashto)**: څو لنډې پوښتنې

**questionsLead** — ⚠️ NOT reviewed
  - **English**: Answer by voice or typing. You can read and change every answer in the next step.
  - **اردو (Urdu)**: بول کر یا لکھ کر جواب دیں۔ اگلے مرحلے میں آپ ہر جواب پڑھ اور بدل سکتے ہیں۔
  - **Roman Urdu**: Bol kar ya likh kar jawab dein. Agle marhale mein aap har jawab parh aur badal sakte hain.
  - **پښتو (Pashto)**: په غږ یا لیکلو ځواب ورکړئ. په بل ګام کې هر ځواب لوستلی او بدلولی شئ.

**questionCount** — ⚠️ NOT reviewed
  - **English**: Question {n} of {total}
  - **اردو (Urdu)**: {total} میں سے سوال {n}
  - **Roman Urdu**: {total} mein se sawal {n}
  - **پښتو (Pashto)**: له {total} څخه پوښتنه {n}

**askedAgain** — ⚠️ NOT reviewed
  - **English**: Your last answer was about something else. We kept it. Please answer this question once more.
  - **اردو (Urdu)**: آپ کا پچھلا جواب کسی اور بات کے بارے میں تھا۔ ہم نے اسے رکھ لیا ہے۔ براہِ کرم اس سوال کا جواب ایک بار پھر دیں۔
  - **Roman Urdu**: Aap ka pichla jawab kisi aur baat ke baare mein tha. Hum ne use rakh liya hai. Baraye meharbani is sawal ka jawab aik baar phir dein.
  - **پښتو (Pashto)**: ستاسو تېر ځواب د بل څه په اړه و. موږ هغه وساته. مهرباني وکړئ دې پوښتنې ته یو ځل بیا ځواب ورکړئ.

**doctorType** — ⚠️ NOT reviewed
  - **English**: Which type of doctor do you need?
  - **اردو (Urdu)**: آپ کو کس قسم کے ڈاکٹر کی ضرورت ہے؟
  - **Roman Urdu**: Aap ko kis qism ke doctor ki zaroorat hai?
  - **پښتو (Pashto)**: تاسو کوم ډول ډاکټر ته اړتیا لرئ؟

**questionsFor** — ⚠️ NOT reviewed
  - **English**: Questions for:
  - **اردو (Urdu)**: سوالات برائے:
  - **Roman Urdu**: Sawalat baraye:
  - **پښتو (Pashto)**: پوښتنې د دې لپاره:

**describePlaceholder** — ⚠️ NOT reviewed
  - **English**: Example: I have had a headache for two days. I take no medicines.
  - **اردو (Urdu)**: مثال: مجھے دو دن سے سر درد ہے۔ میں کوئی دوا نہیں لیتا۔
  - **Roman Urdu**: Misaal: mujhe do din se sar dard hai. Main koi dawa nahi leta.
  - **پښتو (Pashto)**: بېلګه: له دوو ورځو راهیسې مې سر درد کوي. هېڅ درمل نه کاروم.

**listen** — ⚠️ NOT reviewed
  - **English**: Listen
  - **اردو (Urdu)**: سنیں
  - **Roman Urdu**: Sunein
  - **پښتو (Pashto)**: واورئ

**readQuestionsAloud** — ⚠️ NOT reviewed
  - **English**: Read questions aloud
  - **اردو (Urdu)**: سوالات بول کر سنائیں
  - **Roman Urdu**: Sawalat bol kar sunayein
  - **پښتو (Pashto)**: پوښتنې په غږ راته ولولئ

**dictate** — ⚠️ NOT reviewed
  - **English**: Voice
  - **اردو (Urdu)**: آواز
  - **Roman Urdu**: Awaaz
  - **پښتو (Pashto)**: غږ

**stopRecording** — ⚠️ NOT reviewed
  - **English**: Listening… tap to stop
  - **اردو (Urdu)**: سن رہے ہیں… روکنے کے لیے دبائیں
  - **Roman Urdu**: Sun rahe hain… rokne ke liye dabayein
  - **پښتو (Pashto)**: اورېدل کېږي… د درولو لپاره کېکاږئ

**speakNow** — ⚠️ NOT reviewed
  - **English**: The microphone is on. Speak now.
  - **اردو (Urdu)**: مائیک آن ہے۔ اب بولیں۔
  - **Roman Urdu**: Mic on hai. Ab bolein.
  - **پښتو (Pashto)**: مایک چالان دی. اوس خبرې وکړئ.

**transcribing** — ⚠️ NOT reviewed
  - **English**: Turning your voice into text…
  - **اردو (Urdu)**: آپ کی آواز تحریر میں بدلی جا رہی ہے…
  - **Roman Urdu**: Aap ki awaz likhai mein badli ja rahi hai…
  - **پښتو (Pashto)**: ستاسو غږ په لیکنه اړول کېږي…

**checkTranscript** — ⚠️ NOT reviewed
  - **English**: Check the text and correct anything that is wrong.
  - **اردو (Urdu)**: تحریر پڑھیں اور غلطی درست کریں۔
  - **Roman Urdu**: Likhai parhein aur ghalti durust karein.
  - **پښتو (Pashto)**: لیکنه وګورئ او غلطۍ سمې کړئ.

**micUnavailable** — ⚠️ NOT reviewed
  - **English**: The microphone is not available. Please type instead.
  - **اردو (Urdu)**: مائیکروفون دستیاب نہیں۔ براہِ کرم لکھ کر بتائیں۔
  - **Roman Urdu**: Microphone dastyab nahi. Baraye meharbani likh kar batayein.
  - **پښتو (Pashto)**: مایکروفون نشته. مهرباني وکړئ ولیکئ.

**consentLabel** — ⚠️ NOT reviewed
  - **English**: I agree that Shifa Flow may use AI to organise what I write or say into a report and to translate it. For this, my words and voice recordings go to outside companies: Microsoft Azure and Groq. Shifa Flow may share the report with the doctor I book, and show my earlier reports, visits, prescriptions and doctors' notes to any doctor I book later. I can withdraw this in my profile.
  - **اردو (Urdu)**: میں متفق ہوں کہ Shifa Flow میری لکھی یا کہی ہوئی بات کو اے آئی کی مدد سے رپورٹ میں ترتیب دے اور اس کا ترجمہ کرے۔ اس کے لیے میری باتیں اور آواز کی ریکارڈنگ باہر کی کمپنیوں Microsoft Azure اور Groq کو بھیجی جاتی ہیں۔ Shifa Flow وہ رپورٹ میرے منتخب کردہ ڈاکٹر کو دکھا سکتا ہے، اور میری پچھلی رپورٹس، ملاقاتیں، نسخے اور ڈاکٹروں کے نوٹس بعد میں میرے منتخب کردہ ڈاکٹر کو بھی دکھا سکتا ہے۔ میں اپنے پروفائل سے یہ رضامندی واپس لے سکتا ہوں۔
  - **Roman Urdu**: Main razi hoon ke Shifa Flow meri likhi ya kahi baat ko AI ki madad se report mein tarteeb de aur us ka tarjuma kare. Is ke liye meri baatein aur awaaz ki recordings bahar ki companies Microsoft Azure aur Groq ko bheji jati hain. Shifa Flow wo report mere chune hue doctor ko dikha sakta hai, aur meri pichli reports, mulaqatein, nuskhe aur doctors ke notes baad mein mere chune hue doctor ko bhi dikha sakta hai. Main apne profile se ye razamandi wapas le sakta hoon.
  - **پښتو (Pashto)**: زه منم چې Shifa Flow زما لیکلې یا ویلې خبرې د AI په مرسته په راپور کې ترتیب کړي او ویې ژباړي. د دې لپاره زما خبرې او د غږ ثبتونه بهرنیو شرکتونو Microsoft Azure او Groq ته لېږل کېږي. Shifa Flow کولی شي هغه راپور زما ټاکلي ډاکټر ته وښيي، او زما پخواني راپورونه، لیدنې، نسخې او د ډاکټرانو یادښتونه وروسته ټاکل شوي ډاکټر ته هم وښيي. زه دا رضایت له خپل پروفایل څخه بېرته اخیستلی شم.

**continue** — ⚠️ NOT reviewed
  - **English**: Continue
  - **اردو (Urdu)**: آگے بڑھیں
  - **Roman Urdu**: Aage barhein
  - **پښتو (Pashto)**: دوام ورکړئ

**working** — ⚠️ NOT reviewed
  - **English**: Please wait…
  - **اردو (Urdu)**: براہِ کرم انتظار کریں…
  - **Roman Urdu**: Baraye meharbani intezar karein…
  - **پښتو (Pashto)**: مهرباني وکړئ انتظار وکړئ…

**followUpHint** — ⚠️ NOT reviewed
  - **English**: A short question about something you did not mention.
  - **اردو (Urdu)**: اس بات پر ایک مختصر سوال جو آپ نے نہیں بتائی۔
  - **Roman Urdu**: Us baat par aik mukhtasar sawal jo aap ne nahi batayi.
  - **پښتو (Pashto)**: د هغه څه په اړه لنډه پوښتنه چې تاسو ونه ویل.

**answer** — ⚠️ NOT reviewed
  - **English**: Your answer
  - **اردو (Urdu)**: آپ کا جواب
  - **Roman Urdu**: Aap ka jawab
  - **پښتو (Pashto)**: ستاسو ځواب

**skip** — ⚠️ NOT reviewed
  - **English**: Skip
  - **اردو (Urdu)**: چھوڑ دیں
  - **Roman Urdu**: Chhor dein
  - **پښتو (Pashto)**: پرېږدئ

**send** — ⚠️ NOT reviewed
  - **English**: Send
  - **اردو (Urdu)**: بھیجیں
  - **Roman Urdu**: Bhejein
  - **پښتو (Pashto)**: ولیږئ

**reviewDetails** — ⚠️ NOT reviewed
  - **English**: Check your summary
  - **اردو (Urdu)**: اپنا خلاصہ دیکھیں
  - **Roman Urdu**: Apna khulasa dekhein
  - **پښتو (Pashto)**: خپل لنډیز وګورئ

**checkLead** — ⚠️ NOT reviewed
  - **English**: Read each line. “Change” asks that question again and deletes the old answer. No doctor sees these answers until you approve them.
  - **اردو (Urdu)**: ہر لائن پڑھیں۔ ”بدلیں“ دبانے سے وہ سوال دوبارہ پوچھا جاتا ہے اور پرانا جواب مٹ جاتا ہے۔ آپ کی منظوری سے پہلے کوئی ڈاکٹر یہ جوابات نہیں دیکھتا۔
  - **Roman Urdu**: Har line parhein. “Badlein” dabane se wo sawal dobara poocha jata hai aur purana jawab mit jata hai. Aap ki manzoori se pehle koi doctor ye jawabat nahi dekhta.
  - **پښتو (Pashto)**: هره کرښه ولولئ. د «بدل یې کړئ» په کېکاږلو هغه پوښتنه بیا کېږي او زوړ ځواب ړنګېږي. ستاسو له تایید مخکې هېڅ ډاکټر دا ځوابونه نه ویني.

**otherFieldAnswered** — ⚠️ NOT reviewed
  - **English**: You answered the questions for: {answered}. This appointment is with: {booked}. To get the questions for this doctor, press “{button}”.
  - **اردو (Urdu)**: آپ نے ان کے سوالات کے جواب دیے ہیں: {answered}۔ یہ اپائنٹمنٹ ان کے ساتھ ہے: {booked}۔ اس ڈاکٹر کے سوالات کے لیے ”{button}“ دبائیں۔
  - **Roman Urdu**: Aap ne in ke sawalat ke jawab diye hain: {answered}. Ye appointment in ke saath hai: {booked}. Is doctor ke sawalat ke liye “{button}” dabayein.
  - **پښتو (Pashto)**: تاسو د دې ډاکټر پوښتنو ته ځواب ورکړی: {answered}. دا لیدنه له دې ډاکټر سره ده: {booked}. د دې ډاکټر د پوښتنو لپاره «{button}» کېکاږئ.

**approveAndSend** — ⚠️ NOT reviewed
  - **English**: Approve and send to {doctor}
  - **اردو (Urdu)**: منظور کریں اور {doctor} کو بھیجیں
  - **Roman Urdu**: Manzoor karein aur {doctor} ko bhejein
  - **پښتو (Pashto)**: تایید یې کړئ او {doctor} ته یې ولیږئ

**approveAndSave** — ⚠️ NOT reviewed
  - **English**: Approve and save
  - **اردو (Urdu)**: منظور کر کے محفوظ کریں
  - **Roman Urdu**: Manzoor kar ke mehfooz karein
  - **پښتو (Pashto)**: تایید یې کړئ او خوندي یې کړئ

**answersFor** — ⚠️ NOT reviewed
  - **English**: These answers are for your appointment:
  - **اردو (Urdu)**: یہ جوابات آپ کی اس اپائنٹمنٹ کے لیے ہیں:
  - **Roman Urdu**: Ye jawabat aap ki is appointment ke liye hain:
  - **پښتو (Pashto)**: دا ځوابونه ستاسو د دې لیدنې لپاره دي:

**somethingElse** — ⚠️ NOT reviewed
  - **English**: This is about something else
  - **اردو (Urdu)**: یہ کسی اور مسئلے کے بارے میں ہے
  - **Roman Urdu**: Ye kisi aur masle ke baare mein hai
  - **پښتو (Pashto)**: دا د بلې ستونزې په اړه ده

**answersSentTo** — ⚠️ NOT reviewed
  - **English**: Your answers were sent to {doctor}.
  - **اردو (Urdu)**: آپ کے جوابات {doctor} کو بھیج دیے گئے ہیں۔
  - **Roman Urdu**: Aap ke jawabat {doctor} ko bhej diye gaye hain.
  - **پښتو (Pashto)**: ستاسو ځوابونه {doctor} ته ولیږل شول.

**listeningIn** — ⚠️ NOT reviewed
  - **English**: Listening in: {language}
  - **اردو (Urdu)**: سننے کی زبان: {language}
  - **Roman Urdu**: Sunne ki zubaan: {language}
  - **پښتو (Pashto)**: د اورېدو ژبه: {language}

**recordAgain** — ⚠️ NOT reviewed
  - **English**: Record again
  - **اردو (Urdu)**: دوبارہ ریکارڈ کریں
  - **Roman Urdu**: Dobara record karein
  - **پښتو (Pashto)**: بیا یې ثبت کړئ

**clearText** — ⚠️ NOT reviewed
  - **English**: Clear
  - **اردو (Urdu)**: صاف کریں
  - **Roman Urdu**: Saaf karein
  - **پښتو (Pashto)**: پاک یې کړئ

**cancelRecording** — ⚠️ NOT reviewed
  - **English**: Cancel
  - **اردو (Urdu)**: منسوخ کریں
  - **Roman Urdu**: Cancel karein
  - **پښتو (Pashto)**: لغوه یې کړئ

**change** — ⚠️ NOT reviewed
  - **English**: Change
  - **اردو (Urdu)**: بدلیں
  - **Roman Urdu**: Badlein
  - **پښتو (Pashto)**: بدل یې کړئ

**answerNow** — ⚠️ NOT reviewed
  - **English**: Answer now
  - **اردو (Urdu)**: ابھی جواب دیں
  - **Roman Urdu**: Abhi jawab dein
  - **پښتو (Pashto)**: اوس ځواب ورکړئ

**editWords** — ⚠️ NOT reviewed
  - **English**: Edit my words
  - **اردو (Urdu)**: میرے الفاظ درست کریں
  - **Roman Urdu**: Mere alfaaz durust karein
  - **پښتو (Pashto)**: زما خبرې سمې کړئ

**editWordsWarning** — ⚠️ NOT reviewed
  - **English**: When you continue, the questions start again and your earlier answers are deleted.
  - **اردو (Urdu)**: آگے بڑھنے پر سوالات دوبارہ شروع ہوں گے اور آپ کے پچھلے جوابات مٹ جائیں گے۔
  - **Roman Urdu**: Aage barhne par sawalat dobara shuru honge aur aap ke pichle jawabat mit jayenge.
  - **پښتو (Pashto)**: کله چې دوام ورکړئ، پوښتنې به بیا پیل شي او ستاسو مخکیني ځوابونه به ړنګ شي.

**editWordsWarned** — ⚠️ NOT reviewed
  - **English**: The warning stays when you continue: your earlier answers are deleted and no questions are asked. If a mistake caused the warning, go back, choose “Remove draft” and start again.
  - **اردو (Urdu)**: آگے بڑھنے پر بھی انتباہ رہے گا: آپ کے پچھلے جوابات مٹ جائیں گے اور کوئی سوال نہیں پوچھا جائے گا۔ اگر انتباہ غلطی سے آیا ہے تو واپس جائیں، ”یہ جوابات ہٹائیں“ دبائیں اور دوبارہ شروع کریں۔
  - **Roman Urdu**: Aage barhne par bhi warning rahegi: aap ke pichle jawabat mit jayenge aur koi sawal nahi poocha jayega. Agar warning ghalti se aayi hai to wapas jayein, “Ye jawabat hatayein” dabayein aur dobara shuru karein.
  - **پښتو (Pashto)**: که دوام ورکړئ، خبرداری به پاتې وي: ستاسو مخکیني ځوابونه به ړنګ شي او پوښتنې به نه کېږي. که خبرداری د تېروتنې له امله وي، بېرته لاړ شئ، «دا ځوابونه لرې کړئ» کېکاږئ او له سره پیل وکړئ.

**backToAnswers** — ⚠️ NOT reviewed
  - **English**: Back to my answers
  - **اردو (Urdu)**: میرے جوابات پر واپس
  - **Roman Urdu**: Mere jawabat par wapas
  - **پښتو (Pashto)**: بېرته زما ځوابونو ته

**changeDone** — ⚠️ NOT reviewed
  - **English**: Done
  - **اردو (Urdu)**: ہو گیا
  - **Roman Urdu**: Ho gaya
  - **پښتو (Pashto)**: وشو

**undoChange** — ⚠️ NOT reviewed
  - **English**: Undo
  - **اردو (Urdu)**: تبدیلی واپس لیں
  - **Roman Urdu**: Tabdeeli wapas lein
  - **پښتو (Pashto)**: بدلون بېرته کړئ

**changedNotSent** — ⚠️ NOT reviewed
  - **English**: Changed. Not sent yet.
  - **اردو (Urdu)**: بدل دیا گیا۔ ابھی بھیجا نہیں گیا۔
  - **Roman Urdu**: Badal diya gaya. Abhi bheja nahi gaya.
  - **پښتو (Pashto)**: بدل شو. لا نه دی لیږل شوی.

**sendTo** — ⚠️ NOT reviewed
  - **English**: Send to {doctor}
  - **اردو (Urdu)**: {doctor} کو بھیجیں
  - **Roman Urdu**: {doctor} ko bhejein
  - **پښتو (Pashto)**: {doctor} ته یې ولیږئ

**removeDraft** — ⚠️ NOT reviewed
  - **English**: Remove draft
  - **اردو (Urdu)**: یہ جوابات ہٹائیں
  - **Roman Urdu**: Ye jawabat hatayein
  - **پښتو (Pashto)**: دا ځوابونه لرې کړئ

**removeDraftAsk** — ⚠️ NOT reviewed
  - **English**: Remove this draft? Your words, answers and summary are deleted for good.
  - **اردو (Urdu)**: یہ جوابات ہٹائیں؟ آپ کے الفاظ، جوابات اور خلاصہ ہمیشہ کے لیے مٹ جائیں گے۔
  - **Roman Urdu**: Ye jawabat hatayein? Aap ke alfaaz, jawabat aur khulasa hamesha ke liye mit jayenge.
  - **پښتو (Pashto)**: دا ځوابونه لرې کړئ؟ ستاسو خبرې، ځوابونه او لنډیز به د تل لپاره ړنګ شي.

**skipForNow** — ⚠️ NOT reviewed
  - **English**: Skip for now
  - **اردو (Urdu)**: ابھی چھوڑ دیں
  - **Roman Urdu**: Abhi chhor dein
  - **پښتو (Pashto)**: اوس یې پرېږدئ

**skipForNowHint** — ⚠️ NOT reviewed
  - **English**: You can add your answers later from Appointments.
  - **اردو (Urdu)**: آپ بعد میں اپائنٹمنٹس سے اپنے جوابات شامل کر سکتے ہیں۔
  - **Roman Urdu**: Aap baad mein Appointments se apne jawabat shamil kar sakte hain.
  - **پښتو (Pashto)**: تاسو وروسته له لیدنو څخه خپل ځوابونه زیاتولی شئ.

**bookedNextStep** — ⚠️ NOT reviewed
  - **English**: Next, tell us your problem. It helps the doctor get ready for you.
  - **اردو (Urdu)**: اب اپنا مسئلہ بتائیں۔ اس سے ڈاکٹر آپ کے لیے تیار ہو جاتا ہے۔
  - **Roman Urdu**: Ab apna masla batayein. Is se doctor aap ke liye tayyar ho jata hai.
  - **پښتو (Pashto)**: اوس خپله ستونزه ووایاست. دا ډاکټر ته مرسته کوي چې ستاسو لپاره چمتو شي.

**startedOn** — ⚠️ NOT reviewed
  - **English**: You started this on
  - **اردو (Urdu)**: شروع کرنے کی تاریخ:
  - **Roman Urdu**: Shuru karne ki tareekh:
  - **پښتو (Pashto)**: د پیل نېټه:

**savedAnswersTitle** — ⚠️ NOT reviewed
  - **English**: You already have saved answers
  - **اردو (Urdu)**: آپ کے پاس پہلے سے محفوظ جوابات ہیں
  - **Roman Urdu**: Aap ke paas pehle se mehfooz jawabat hain
  - **پښتو (Pashto)**: تاسو سره مخکې خوندي ځوابونه شته

**savedOn** — ⚠️ NOT reviewed
  - **English**: Saved on
  - **اردو (Urdu)**: محفوظ کرنے کی تاریخ:
  - **Roman Urdu**: Mehfooz karne ki tareekh:
  - **پښتو (Pashto)**: د خوندي کولو نېټه:

**sendSavedAnswers** — ⚠️ NOT reviewed
  - **English**: Send my saved answers
  - **اردو (Urdu)**: میرے محفوظ جوابات بھیجیں
  - **Roman Urdu**: Mere mehfooz jawabat bhejein
  - **پښتو (Pashto)**: زما خوندي ځوابونه ولیږئ

**reportTitle** — ⚠️ NOT reviewed
  - **English**: Your symptom report
  - **اردو (Urdu)**: آپ کی علامات کی رپورٹ
  - **Roman Urdu**: Aap ki alamaat ki report
  - **پښتو (Pashto)**: ستاسو د نښو راپور

**summaryTitle** — ⚠️ NOT reviewed
  - **English**: Your summary
  - **اردو (Urdu)**: آپ کا خلاصہ
  - **Roman Urdu**: Aap ka khulasa
  - **پښتو (Pashto)**: ستاسو لنډیز

**reportLead** — ⚠️ NOT reviewed
  - **English**: Read each line. Fix anything that is wrong, then send it. Your doctor sees the latest version you sent.
  - **اردو (Urdu)**: ہر لائن پڑھیں۔ غلطی ہو تو ٹھیک کریں، پھر بھیج دیں۔ ڈاکٹر آپ کی آخری بھیجی ہوئی بات دیکھے گا۔
  - **Roman Urdu**: Har line parhein. Ghalti ho to theek karein, phir bhej dein. Doctor aap ki aakhri bheji hui baat dekhega.
  - **پښتو (Pashto)**: هره کرښه ولولئ. غلطي وي نو سمه یې کړئ، بیا یې ولیږئ. ډاکټر به ستاسو وروستی لیږل شوی وویني.

**reportPassword** — ⚠️ NOT reviewed
  - **English**: Your summary opens with your password. Type the password you sign in with.
  - **اردو (Urdu)**: آپ کا خلاصہ آپ کے پاس ورڈ سے کھلتا ہے۔ وہی پاس ورڈ لکھیں جس سے آپ سائن ان کرتے ہیں۔
  - **Roman Urdu**: Aap ka khulasa aap ke password se khulta hai. Wahi password likhein jis se aap sign in karte hain.
  - **پښتو (Pashto)**: ستاسو لنډیز ستاسو په پټنوم پرانیستل کېږي. هغه پټنوم ولیکئ چې پرې ننوځئ.

**reportOpen** — ⚠️ NOT reviewed
  - **English**: Show my summary
  - **اردو (Urdu)**: میرا خلاصہ دکھائیں
  - **Roman Urdu**: Mera khulasa dikhayein
  - **پښتو (Pashto)**: زما لنډیز وښایاست

**missing** — ⚠️ NOT reviewed
  - **English**: Missing
  - **اردو (Urdu)**: موجود نہیں
  - **Roman Urdu**: Maujood nahi
  - **پښتو (Pashto)**: نشته

**notSure** — ⚠️ NOT reviewed
  - **English**: Not sure, please check
  - **اردو (Urdu)**: یقینی نہیں، براہِ کرم دیکھیں
  - **Roman Urdu**: Yaqeeni nahi, baraye meharbani dekhein
  - **پښتو (Pashto)**: ډاډه نه دی، مهرباني وکړئ وګورئ

**fromYourWords** — ⚠️ NOT reviewed
  - **English**: From your words
  - **اردو (Urdu)**: آپ کے الفاظ سے
  - **Roman Urdu**: Aap ke alfaz se
  - **پښتو (Pashto)**: ستاسو له ټکو

**sendChanges** — ⚠️ NOT reviewed
  - **English**: Send changes
  - **اردو (Urdu)**: تبدیلیاں بھیجیں
  - **Roman Urdu**: Tabdeeliyan bhejein
  - **پښتو (Pashto)**: بدلونونه ولیږئ

**changesSent** — ⚠️ NOT reviewed
  - **English**: Saved. Your doctor will see this version.
  - **اردو (Urdu)**: محفوظ ہو گیا۔ ڈاکٹر یہی نئی بات دیکھے گا۔
  - **Roman Urdu**: Mehfooz ho gaya. Doctor yehi nayi baat dekhega.
  - **پښتو (Pashto)**: خوندي شو. ډاکټر به همدا نوې بڼه وویني.

**saveChanges** — ⚠️ NOT reviewed
  - **English**: Save changes
  - **اردو (Urdu)**: تبدیلیاں محفوظ کریں
  - **Roman Urdu**: Tabdeeliyan mehfooz karein
  - **پښتو (Pashto)**: بدلونونه خوندي کړئ

**submitted** — ⚠️ NOT reviewed
  - **English**: Your answers are saved.
  - **اردو (Urdu)**: آپ کے جوابات محفوظ ہو گئے ہیں۔
  - **Roman Urdu**: Aap ke jawabat mehfooz ho gaye hain.
  - **پښتو (Pashto)**: ستاسو ځوابونه خوندي شول.

**findDoctorWithReport** — ⚠️ NOT reviewed
  - **English**: Book an appointment
  - **اردو (Urdu)**: اپائنٹمنٹ بک کریں
  - **Roman Urdu**: Appointment book karein
  - **پښتو (Pashto)**: لیدنه ونیسئ

**noAppointments** — ⚠️ NOT reviewed
  - **English**: You have no appointments yet
  - **اردو (Urdu)**: ابھی آپ کی کوئی اپائنٹمنٹ نہیں
  - **Roman Urdu**: Abhi aap ki koi appointment nahi
  - **پښتو (Pashto)**: تر اوسه ستاسو لیدنه نشته

**statusConfirmed** — ⚠️ NOT reviewed
  - **English**: Confirmed
  - **اردو (Urdu)**: تصدیق شدہ
  - **Roman Urdu**: Confirmed
  - **پښتو (Pashto)**: تایید شوې

**statusCompleted** — ⚠️ NOT reviewed
  - **English**: Completed
  - **اردو (Urdu)**: مکمل
  - **Roman Urdu**: Mukammal
  - **پښتو (Pashto)**: بشپړه

**statusCancelled** — ⚠️ NOT reviewed
  - **English**: Cancelled
  - **اردو (Urdu)**: منسوخ
  - **Roman Urdu**: Mansookh
  - **پښتو (Pashto)**: لغوه شوې

**statusMissed** — ⚠️ NOT reviewed
  - **English**: Missed
  - **اردو (Urdu)**: رہ گئی
  - **Roman Urdu**: Reh gayi
  - **پښتو (Pashto)**: پاتې شوې

**join** — ⚠️ NOT reviewed
  - **English**: Join call
  - **اردو (Urdu)**: کال میں شامل ہوں
  - **Roman Urdu**: Call join karein
  - **پښتو (Pashto)**: کال ته ورشئ

**viewOrChange** — ⚠️ NOT reviewed
  - **English**: View or change
  - **اردو (Urdu)**: دیکھیں یا بدلیں
  - **Roman Urdu**: Dekhein ya badlein
  - **پښتو (Pashto)**: وګورئ یا یې بدل کړئ

**tellDoctorProblem** — ⚠️ NOT reviewed
  - **English**: Tell the doctor your problem
  - **اردو (Urdu)**: ڈاکٹر کو اپنا مسئلہ بتائیں
  - **Roman Urdu**: Doctor ko apna masla batayein
  - **پښتو (Pashto)**: ډاکټر ته خپله ستونزه ووایاست

**reschedule** — ⚠️ NOT reviewed
  - **English**: Change time
  - **اردو (Urdu)**: وقت بدلیں
  - **Roman Urdu**: Waqt badlein
  - **پښتو (Pashto)**: وخت بدل کړئ

**cancel** — ⚠️ NOT reviewed
  - **English**: Cancel visit
  - **اردو (Urdu)**: اپائنٹمنٹ منسوخ کریں
  - **Roman Urdu**: Appointment cancel karein
  - **پښتو (Pashto)**: لیدنه لغوه کړئ

**cancelAsk** — ⚠️ NOT reviewed
  - **English**: Cancel this visit?
  - **اردو (Urdu)**: یہ اپائنٹمنٹ منسوخ کریں؟
  - **Roman Urdu**: Ye appointment cancel karein?
  - **پښتو (Pashto)**: دا لیدنه لغوه کړئ؟

**keep** — ⚠️ NOT reviewed
  - **English**: Keep it
  - **اردو (Urdu)**: رہنے دیں
  - **Roman Urdu**: Rehne dein
  - **پښتو (Pashto)**: پرېږدئ

**notReviewed** — ⚠️ NOT reviewed
  - **English**: Not yet checked by a doctor
  - **اردو (Urdu)**: ڈاکٹر نے ابھی نہیں دیکھا
  - **Roman Urdu**: Doctor ne abhi nahi dekha
  - **پښتو (Pashto)**: ډاکټر لا نه دی کتلی

**reviewed** — ⚠️ NOT reviewed
  - **English**: Checked by a doctor
  - **اردو (Urdu)**: ڈاکٹر نے دیکھ لیا
  - **Roman Urdu**: Doctor ne dekh liya
  - **پښتو (Pashto)**: ډاکټر کتلی دی

**joinCall** — ⚠️ NOT reviewed
  - **English**: Join the video call
  - **اردو (Urdu)**: ویڈیو کال میں شامل ہوں
  - **Roman Urdu**: Video call join karein
  - **پښتو (Pashto)**: ویډیو کال ته ورشئ

**audioOnly** — ⚠️ NOT reviewed
  - **English**: Audio only
  - **اردو (Urdu)**: صرف آواز
  - **Roman Urdu**: Sirf awaz
  - **پښتو (Pashto)**: یوازې غږ

**waitingFor** — ⚠️ NOT reviewed
  - **English**: Waiting for the other person to join…
  - **اردو (Urdu)**: دوسرے شخص کے شامل ہونے کا انتظار ہے…
  - **Roman Urdu**: Doosre shakhs ke shamil hone ka intezar hai…
  - **پښتو (Pashto)**: د بل کس د ورتګ انتظار دی…

**connected** — ⚠️ NOT reviewed
  - **English**: Connected
  - **اردو (Urdu)**: رابطہ ہو گیا
  - **Roman Urdu**: Rabta ho gaya
  - **پښتو (Pashto)**: وصل شو

**peerLeft** — ⚠️ NOT reviewed
  - **English**: The other person left the call.
  - **اردو (Urdu)**: دوسرا شخص کال سے چلا گیا۔
  - **Roman Urdu**: Doosra shakhs call se chala gaya.
  - **پښتو (Pashto)**: بل کس له کاله ووت.

**muteMic** — ⚠️ NOT reviewed
  - **English**: Microphone on or off
  - **اردو (Urdu)**: مائیکروفون آن یا آف
  - **Roman Urdu**: Microphone on ya off
  - **پښتو (Pashto)**: مایکروفون چالان یا بند

**toggleCamera** — ⚠️ NOT reviewed
  - **English**: Camera on or off
  - **اردو (Urdu)**: کیمرہ آن یا آف
  - **Roman Urdu**: Camera on ya off
  - **پښتو (Pashto)**: کمره چالانه یا بنده

**connectingAgain** — ⚠️ NOT reviewed
  - **English**: Connecting again. Please wait…
  - **اردو (Urdu)**: دوبارہ جوڑا جا رہا ہے۔ انتظار کریں…
  - **Roman Urdu**: Dobara connect ho raha hai. Intezar karein…
  - **پښتو (Pashto)**: بیا نښلول کېږي. انتظار وکړئ…

**callFailed** — ⚠️ NOT reviewed
  - **English**: The call could not connect. Check your internet, then press “Try again”.
  - **اردو (Urdu)**: کال نہیں جڑ سکی۔ اپنا انٹرنیٹ دیکھیں، پھر ’دوبارہ کوشش کریں‘ دبائیں۔
  - **Roman Urdu**: Call connect nahi ho saki. Apna internet check karein, phir ‘Dobara koshish karein’ dabayein.
  - **پښتو (Pashto)**: کال ونه نښلېده. خپل انټرنېټ وګورئ، بیا ’بیا هڅه وکړئ‘ کېکاږئ.

**leaveCall** — ⚠️ NOT reviewed
  - **English**: Leave call
  - **اردو (Urdu)**: کال چھوڑیں
  - **Roman Urdu**: Call chhorein
  - **پښتو (Pashto)**: کال پرېږدئ

**noDevice** — ⚠️ NOT reviewed
  - **English**: No camera or microphone was found. Check that one is connected, or choose “Audio only”.
  - **اردو (Urdu)**: کوئی کیمرہ یا مائیکروفون نہیں ملا۔ دیکھیں کہ کوئی لگا ہے، یا ’صرف آواز‘ چنیں۔
  - **Roman Urdu**: Koi camera ya microphone nahi mila. Dekhein ke koi laga hai, ya ‘Sirf awaz’ chunein.
  - **پښتو (Pashto)**: هېڅ کمره یا مایکروفون ونه موندل شو. وګورئ چې یو یې لګېدلی وي، یا ’یوازې غږ‘ وټاکئ.

**noCallsHere** — ⚠️ NOT reviewed
  - **English**: This browser cannot make video calls. Open this page in Chrome or Safari.
  - **اردو (Urdu)**: اس براؤزر میں ویڈیو کال نہیں ہو سکتی۔ یہ صفحہ Chrome یا Safari میں کھولیں۔
  - **Roman Urdu**: Is browser mein video call nahi ho sakti. Yeh page Chrome ya Safari mein kholein.
  - **پښتو (Pashto)**: په دې براوزر کې ویډیو کال نه کېږي. دا پاڼه په Chrome یا Safari کې پرانیزئ.

**noMedia** — ⚠️ NOT reviewed
  - **English**: Camera or microphone access was refused.
  - **اردو (Urdu)**: کیمرے یا مائیکروفون کی اجازت نہیں ملی۔
  - **Roman Urdu**: Camera ya microphone ki ijazat nahi mili.
  - **پښتو (Pashto)**: کمرې یا مایکروفون ته اجازه ورنه کړل شوه.

**recordsLead** — ⚠️ NOT reviewed
  - **English**: Everything about your care in one place: your appointments, what you told us, and notes and medicines from your doctor.
  - **اردو (Urdu)**: آپ کی صحت کی ہر چیز ایک جگہ: اپائنٹمنٹس، آپ کے بتائے ہوئے جوابات، اور ڈاکٹر کے نوٹس اور دوائیں۔
  - **Roman Urdu**: Aap ki sehat ki har cheez aik jagah: appointments, aap ke bataye hue jawabat, aur doctor ke notes aur dawaein.
  - **پښتو (Pashto)**: ستاسو د روغتیا هر څه یو ځای: لیدنې، ستاسو ځوابونه، او د ډاکټر یادښتونه او درمل.

**bookedVisits** — ⚠️ NOT reviewed
  - **English**: Booked appointments
  - **اردو (Urdu)**: بک کی ہوئی اپائنٹمنٹس
  - **Roman Urdu**: Book ki hui appointments
  - **پښتو (Pashto)**: ټاکل شوې لیدنې

**unsentAnswers** — ⚠️ NOT reviewed
  - **English**: Answers you have not sent yet
  - **اردو (Urdu)**: جوابات جو آپ نے ابھی نہیں بھیجے
  - **Roman Urdu**: Jawabat jo aap ne abhi nahi bheje
  - **پښتو (Pashto)**: هغه ځوابونه چې تاسو لا نه دي لیږلي

**pastVisits** — ⚠️ NOT reviewed
  - **English**: Past visits
  - **اردو (Urdu)**: پچھلی ملاقاتیں
  - **Roman Urdu**: Pichli mulaqatein
  - **پښتو (Pashto)**: تېرې لیدنې

**pastVisitsLead** — ⚠️ NOT reviewed
  - **English**: Press a visit to read what the doctor wrote.
  - **اردو (Urdu)**: ڈاکٹر نے جو لکھا، وہ پڑھنے کے لیے ملاقات کو دبائیں۔
  - **Roman Urdu**: Doctor ne jo likha, wo parhne ke liye mulaqat ko dabayein.
  - **پښتو (Pashto)**: د ډاکټر د لیکنې د لوستلو لپاره لیدنه کېکاږئ.

**otherEntries** — ⚠️ NOT reviewed
  - **English**: Cancelled and missed visits, and other answers
  - **اردو (Urdu)**: منسوخ یا رہ جانے والی ملاقاتیں اور دوسرے جوابات
  - **Roman Urdu**: Mansookh ya reh jane wali mulaqatein aur doosre jawabat
  - **پښتو (Pashto)**: لغوه یا پاتې شوې لیدنې او نور ځوابونه

**writtenBy** — ⚠️ NOT reviewed
  - **English**: Written by {doctor}
  - **اردو (Urdu)**: {doctor} نے لکھا
  - **Roman Urdu**: {doctor} ne likha
  - **پښتو (Pashto)**: {doctor} لیکلي

**medicineCount** — ⚠️ NOT reviewed
  - **English**: Medicines: {count}
  - **اردو (Urdu)**: دوائیں: {count}
  - **Roman Urdu**: Dawaein: {count}
  - **پښتو (Pashto)**: درمل: {count}

**conditionsYours** — ⚠️ NOT reviewed
  - **English**: In your own words, from your profile
  - **اردو (Urdu)**: آپ کے اپنے الفاظ میں، آپ کے پروفائل سے
  - **Roman Urdu**: Aap ke apne alfaaz mein, aap ke profile se
  - **پښتو (Pashto)**: ستاسو په خپلو ټکو کې، ستاسو له پروفایل څخه

**conditionsNone** — ⚠️ NOT reviewed
  - **English**: Nothing written in your profile.
  - **اردو (Urdu)**: آپ کے پروفائل میں کچھ نہیں لکھا۔
  - **Roman Urdu**: Aap ke profile mein kuch nahi likha.
  - **پښتو (Pashto)**: ستاسو په پروفایل کې هېڅ نه دي لیکل شوي.

**recordsPassword** — ⚠️ NOT reviewed
  - **English**: Your records open with your password. Type the password you sign in with.
  - **اردو (Urdu)**: آپ کا ریکارڈ آپ کے پاس ورڈ سے کھلتا ہے۔ وہی پاس ورڈ لکھیں جس سے آپ سائن ان کرتے ہیں۔
  - **Roman Urdu**: Aap ka record aap ke password se khulta hai. Wahi password likhein jis se aap sign in karte hain.
  - **پښتو (Pashto)**: ستاسو ریکارډ ستاسو په پټنوم پرانیستل کېږي. هغه پټنوم ولیکئ چې پرې ننوځئ.

**filesTitle** — ⚠️ NOT reviewed
  - **English**: Files from earlier doctor visits
  - **اردو (Urdu)**: ڈاکٹر کی پچھلی ملاقاتوں کی فائلیں
  - **Roman Urdu**: Doctor ki pichli mulaqaton ki files
  - **پښتو (Pashto)**: د ډاکټر د پخوانیو لیدنو فایلونه

**filesLead** — ⚠️ NOT reviewed
  - **English**: Add reports, prescriptions or test results that you already have. Take a photo of the paper, or choose a PDF, JPG or PNG file.
  - **اردو (Urdu)**: جو رپورٹس، نسخے یا ٹیسٹ کے نتائج آپ کے پاس پہلے سے ہیں، وہ یہاں شامل کریں۔ کاغذ کی تصویر لیں، یا PDF، JPG یا PNG فائل چنیں۔
  - **Roman Urdu**: Jo reports, nuskhe ya test ke nataij aap ke paas pehle se hain, wo yahan shamil karein. Kaghaz ki tasveer lein, ya PDF, JPG ya PNG file chunein.
  - **پښتو (Pashto)**: هغه راپورونه، نسخې یا د ټېسټ پایلې چې له مخکې یې لرئ، دلته ورزیات کړئ. د کاغذ انځور واخلئ، یا PDF، JPG یا PNG فایل وټاکئ.

**filesAtOnce** — ⚠️ NOT reviewed
  - **English**: A file is saved as soon as you add it. Every doctor you have a coming appointment with can open it, until that appointment ends.
  - **اردو (Urdu)**: فائل شامل کرتے ہی محفوظ ہو جاتی ہے۔ جس ڈاکٹر کے ساتھ آپ کی آنے والی اپائنٹمنٹ ہے، وہ اپائنٹمنٹ ختم ہونے تک اسے کھول سکتا ہے۔
  - **Roman Urdu**: File shamil karte hi mehfooz ho jati hai. Jis doctor ke sath aap ki aane wali appointment hai, wo appointment khatam hone tak use khol sakta hai.
  - **پښتو (Pashto)**: فایل چې ورزیات کړئ سمدستي خوندي کېږي. هر ډاکټر چې تاسو ورسره راتلونکې لیدنه لرئ، د هغې لیدنې تر پایه یې پرانیستلی شي.

**filesLink** — ⚠️ NOT reviewed
  - **English**: Add files from earlier visits
  - **اردو (Urdu)**: پچھلی ملاقاتوں کی فائلیں شامل کریں
  - **Roman Urdu**: Pichli mulaqaton ki files shamil karein
  - **پښتو (Pashto)**: د پخوانیو لیدنو فایلونه ورزیات کړئ

**filesAdd** — ⚠️ NOT reviewed
  - **English**: Add a file
  - **اردو (Urdu)**: فائل شامل کریں
  - **Roman Urdu**: File shamil karein
  - **پښتو (Pashto)**: فایل ورزیات کړئ

**filesAdding** — ⚠️ NOT reviewed
  - **English**: Adding {name}…
  - **اردو (Urdu)**: {name} شامل ہو رہی ہے…
  - **Roman Urdu**: {name} shamil ho rahi hai…
  - **پښتو (Pashto)**: {name} ورزیاتېږي…

**filesSaved** — ⚠️ NOT reviewed
  - **English**: Saved files: {n}
  - **اردو (Urdu)**: محفوظ فائلیں: {n}
  - **Roman Urdu**: Mehfooz files: {n}
  - **پښتو (Pashto)**: خوندي فایلونه: {n}

**removeFile** — ⚠️ NOT reviewed
  - **English**: Remove
  - **اردو (Urdu)**: ہٹائیں
  - **Roman Urdu**: Hatayein
  - **پښتو (Pashto)**: لرې یې کړئ

**removeFileAsk** — ⚠️ NOT reviewed
  - **English**: Remove {name}? It is deleted for good, and no doctor can open it any more.
  - **اردو (Urdu)**: {name} ہٹائیں؟ یہ ہمیشہ کے لیے مٹ جائے گی، اور کوئی ڈاکٹر اسے نہیں کھول سکے گا۔
  - **Roman Urdu**: {name} hatayein? Ye hamesha ke liye mit jayegi, aur koi doctor use nahi khol sakega.
  - **پښتو (Pashto)**: {name} لرې کړئ؟ دا به د تل لپاره ړنګ شي، او هېڅ ډاکټر به یې نه شي پرانیستلی.

**howKeptTitle** — ⚠️ NOT reviewed
  - **English**: How your records are kept and shared
  - **اردو (Urdu)**: آپ کا ریکارڈ کیسے محفوظ ہوتا اور ڈاکٹر تک پہنچتا ہے
  - **Roman Urdu**: Aap ka record kaise mehfooz hota aur doctor tak pohanchta hai
  - **پښتو (Pashto)**: ستاسو ریکارډ څنګه خوندي کېږي او ډاکټر ته رسېږي

**howKeptSaved** — ⚠️ NOT reviewed
  - **English**: Your summary goes to the doctor of your appointment when you approve it. A file is saved as soon as you add it.
  - **اردو (Urdu)**: آپ کا خلاصہ آپ کی منظوری پر آپ کی اپائنٹمنٹ والے ڈاکٹر کو جاتا ہے۔ فائل شامل کرتے ہی محفوظ ہو جاتی ہے۔
  - **Roman Urdu**: Aap ka khulasa aap ki manzoori par aap ki appointment wale doctor ko jata hai. File shamil karte hi mehfooz ho jati hai.
  - **پښتو (Pashto)**: ستاسو لنډیز ستاسو په تایید سره د لیدنې ډاکټر ته ځي. فایل چې ورزیات کړئ سمدستي خوندي کېږي.

**howKeptLink** — ⚠️ NOT reviewed
  - **English**: There is no link to copy or send. The doctor signs in to their own Shifa Flow account and finds your summary and files inside your appointment.
  - **اردو (Urdu)**: کوئی لنک کاپی کرنے یا بھیجنے کی ضرورت نہیں۔ ڈاکٹر اپنے Shifa Flow اکاؤنٹ میں سائن ان کرتا ہے اور آپ کی اپائنٹمنٹ کے اندر آپ کا خلاصہ اور فائلیں دیکھتا ہے۔
  - **Roman Urdu**: Koi link copy karne ya bhejne ki zaroorat nahi. Doctor apne Shifa Flow account mein sign in karta hai aur aap ki appointment ke andar aap ka khulasa aur files dekhta hai.
  - **پښتو (Pashto)**: د کوم لینک کاپي کولو یا لېږلو ته اړتیا نشته. ډاکټر خپل Shifa Flow حساب ته ننوځي او ستاسو د لیدنې دننه ستاسو لنډیز او فایلونه ویني.

**howKeptPaid** — ⚠️ NOT reviewed
  - **English**: If the appointment has a fee, the doctor sees them after you pay.
  - **اردو (Urdu)**: اگر اپائنٹمنٹ کی فیس ہے تو ڈاکٹر ادائیگی کے بعد یہ دیکھتا ہے۔
  - **Roman Urdu**: Agar appointment ki fees hai to doctor adaigi ke baad ye dekhta hai.
  - **پښتو (Pashto)**: که لیدنه فیس لري، نو ډاکټر یې له پیسو ورکولو وروسته ویني.

**howKeptDoctors** — ⚠️ NOT reviewed
  - **English**: A doctor you have a coming appointment with also sees your earlier visits. This closes when the appointment ends. Each doctor keeps only their own visits with you.
  - **اردو (Urdu)**: جس ڈاکٹر کے ساتھ آپ کی آنے والی اپائنٹمنٹ ہے وہ آپ کی پچھلی ملاقاتیں بھی دیکھتا ہے۔ اپائنٹمنٹ ختم ہونے پر یہ بند ہو جاتا ہے۔ ہر ڈاکٹر کے پاس صرف آپ کے ساتھ اپنی ملاقاتیں رہتی ہیں۔
  - **Roman Urdu**: Jis doctor ke sath aap ki aane wali appointment hai wo aap ki pichli mulaqatein bhi dekhta hai. Appointment khatam hone par ye band ho jata hai. Har doctor ke paas sirf aap ke sath apni mulaqatein rehti hain.
  - **پښتو (Pashto)**: هر ډاکټر چې تاسو ورسره راتلونکې لیدنه لرئ، ستاسو پخوانۍ لیدنې هم ویني. د لیدنې په پای کې دا بندېږي. له هر ډاکټر سره یوازې له تاسو سره خپلې لیدنې پاتې کېږي.

**howKeptYou** — ⚠️ NOT reviewed
  - **English**: You can open everything at any time in Health records, with your password. There you can also remove a file.
  - **اردو (Urdu)**: آپ سب کچھ کسی بھی وقت ”طبی ریکارڈ“ میں اپنے پاس ورڈ سے کھول سکتے ہیں۔ وہاں آپ فائل ہٹا بھی سکتے ہیں۔
  - **Roman Urdu**: Aap sab kuch kisi bhi waqt “Tibbi record” mein apne password se khol sakte hain. Wahan aap file hata bhi sakte hain.
  - **پښتو (Pashto)**: تاسو هر څه هر وخت په «روغتیايي ریکارډ» کې په خپل پټنوم پرانیستلی شئ. هلته فایل لرې کولی هم شئ.

**recordsOpen** — ⚠️ NOT reviewed
  - **English**: Show my records
  - **اردو (Urdu)**: میرا ریکارڈ دکھائیں
  - **Roman Urdu**: Mera record dikhayein
  - **پښتو (Pashto)**: زما ریکارډ وښایاست

**wholeRecordTitle** — ⚠️ NOT reviewed
  - **English**: My whole health history
  - **اردو (Urdu)**: میرا مکمل طبی ریکارڈ
  - **Roman Urdu**: Mera poora tibbi record
  - **پښتو (Pashto)**: زما بشپړ روغتیايي ریکارډ

**wholeRecordLead** — ⚠️ NOT reviewed
  - **English**: Everything from the day you opened your account until today, and your booked appointments. To see it, type the password you sign in with.
  - **اردو (Urdu)**: اکاؤنٹ بننے کے دن سے آج تک سب کچھ، اور آپ کی بک کی ہوئی اپائنٹمنٹس۔ دیکھنے کے لیے وہی پاس ورڈ لکھیں جس سے آپ سائن ان کرتے ہیں۔
  - **Roman Urdu**: Account banne ke din se aaj tak sab kuch, aur aap ki book ki hui appointments. Dekhne ke liye wahi password likhein jis se aap sign in karte hain.
  - **پښتو (Pashto)**: د حساب جوړېدو له ورځې تر نن پورې هر څه، او ستاسو ټاکل شوې لیدنې. د لیدلو لپاره هغه پټنوم ولیکئ چې پرې ننوځئ.

**wholeRecordOpen** — ⚠️ NOT reviewed
  - **English**: Show my whole history
  - **اردو (Urdu)**: مکمل ریکارڈ دکھائیں
  - **Roman Urdu**: Poora record dikhayein
  - **پښتو (Pashto)**: بشپړ ریکارډ وښایاست

**wholeRecordDays** — ⚠️ NOT reviewed
  - **English**: From {from} to {to}
  - **اردو (Urdu)**: {from} سے {to} تک
  - **Roman Urdu**: {from} se {to} tak
  - **پښتو (Pashto)**: له {from} څخه تر {to} پورې

**wholeRecordConditions** — ⚠️ NOT reviewed
  - **English**: Known health conditions
  - **اردو (Urdu)**: پہلے سے موجود بیماریاں
  - **Roman Urdu**: Pehle se maujood bimariyan
  - **پښتو (Pashto)**: مخکینۍ ناروغۍ

**noRecords** — ⚠️ NOT reviewed
  - **English**: Nothing here yet. Your appointments and answers will appear here.
  - **اردو (Urdu)**: ابھی کچھ نہیں۔ آپ کی اپائنٹمنٹس اور جوابات یہاں نظر آئیں گے۔
  - **Roman Urdu**: Abhi kuch nahi. Aap ki appointments aur jawabat yahan nazar aayenge.
  - **پښتو (Pashto)**: تر اوسه هېڅ نشته. ستاسو لیدنې او ځوابونه به دلته ښکاره شي.

**doctorNotes** — ⚠️ NOT reviewed
  - **English**: Doctor's notes
  - **اردو (Urdu)**: ڈاکٹر کے نوٹس
  - **Roman Urdu**: Doctor ke notes
  - **پښتو (Pashto)**: د ډاکټر یادښتونه

**assessment** — ⚠️ NOT reviewed
  - **English**: What the doctor found
  - **اردو (Urdu)**: ڈاکٹر نے کیا دیکھا
  - **Roman Urdu**: Doctor ne kya dekha
  - **پښتو (Pashto)**: ډاکټر څه وموندل

**followUp** — ⚠️ NOT reviewed
  - **English**: What to do next
  - **اردو (Urdu)**: آگے کیا کرنا ہے
  - **Roman Urdu**: Aage kya karna hai
  - **پښتو (Pashto)**: وروسته څه کول

**prescription** — ⚠️ NOT reviewed
  - **English**: Prescription
  - **اردو (Urdu)**: نسخہ
  - **Roman Urdu**: Nuskha
  - **پښتو (Pashto)**: نسخه

**prescriptionWithdrawn** — ⚠️ NOT reviewed
  - **English**: Prescription withdrawn on {date}
  - **اردو (Urdu)**: نسخہ {date} کو واپس لیا گیا
  - **Roman Urdu**: Nuskha {date} ko wapas liya gaya
  - **پښتو (Pashto)**: نسخه په {date} بېرته واخیستل شوه

**medicine** — ⚠️ NOT reviewed
  - **English**: Medicine
  - **اردو (Urdu)**: دوا
  - **Roman Urdu**: Dawa
  - **پښتو (Pashto)**: درمل

**dose** — ⚠️ NOT reviewed
  - **English**: Dose
  - **اردو (Urdu)**: مقدار
  - **Roman Urdu**: Miqdar
  - **پښتو (Pashto)**: اندازه

**frequency** — ⚠️ NOT reviewed
  - **English**: How often
  - **اردو (Urdu)**: کتنی بار
  - **Roman Urdu**: Kitni baar
  - **پښتو (Pashto)**: څو ځله

**duration** — ⚠️ NOT reviewed
  - **English**: For how long
  - **اردو (Urdu)**: کب تک
  - **Roman Urdu**: Kab tak
  - **پښتو (Pashto)**: تر کومه وخته

**instructions** — ⚠️ NOT reviewed
  - **English**: Instructions
  - **اردو (Urdu)**: ہدایات
  - **Roman Urdu**: Hidayaat
  - **پښتو (Pashto)**: لارښوونې

**patient** — ⚠️ NOT reviewed
  - **English**: Patient
  - **اردو (Urdu)**: مریض
  - **Roman Urdu**: Mareez
  - **پښتو (Pashto)**: ناروغ

**doctor** — ⚠️ NOT reviewed
  - **English**: Doctor
  - **اردو (Urdu)**: ڈاکٹر
  - **Roman Urdu**: Doctor
  - **پښتو (Pashto)**: ډاکټر

**date** — ⚠️ NOT reviewed
  - **English**: Date
  - **اردو (Urdu)**: تاریخ
  - **Roman Urdu**: Tareekh
  - **پښتو (Pashto)**: نېټه

**print** — ⚠️ NOT reviewed
  - **English**: Print
  - **اردو (Urdu)**: پرنٹ کریں
  - **Roman Urdu**: Print karein
  - **پښتو (Pashto)**: چاپ کړئ

**recordsAnswers** — ⚠️ NOT reviewed
  - **English**: What you told us
  - **اردو (Urdu)**: آپ نے جو بتایا
  - **Roman Urdu**: Aap ne jo bataya
  - **پښتو (Pashto)**: تاسو چې څه ووې

**answersNotFinished** — ⚠️ NOT reviewed
  - **English**: Not finished
  - **اردو (Urdu)**: مکمل نہیں ہوئے
  - **Roman Urdu**: Mukammal nahi hue
  - **پښتو (Pashto)**: بشپړ شوي نه دي

**answersNotSent** — ⚠️ NOT reviewed
  - **English**: Not sent yet
  - **اردو (Urdu)**: ابھی بھیجے نہیں گئے
  - **Roman Urdu**: Abhi bheje nahi gaye
  - **پښتو (Pashto)**: تر اوسه نه دي لیږل شوي

**answersSaved** — ⚠️ NOT reviewed
  - **English**: Saved, not sent to a doctor yet
  - **اردو (Urdu)**: محفوظ ہیں، ڈاکٹر کو ابھی نہیں بھیجے
  - **Roman Urdu**: Mehfooz hain, doctor ko abhi nahi bheje
  - **پښتو (Pashto)**: خوندي دي، ډاکټر ته تر اوسه نه دي لیږل شوي

**answersSent** — ⚠️ NOT reviewed
  - **English**: Sent to your doctor
  - **اردو (Urdu)**: ڈاکٹر کو بھیج دیے گئے
  - **Roman Urdu**: Doctor ko bhej diye gaye
  - **پښتو (Pashto)**: ډاکټر ته ولیږل شول

**answersReplaced** — ⚠️ NOT reviewed
  - **English**: Replaced by newer answers
  - **اردو (Urdu)**: نئے جوابات نے جگہ لے لی
  - **Roman Urdu**: Naye jawabat ne jagah le li
  - **پښتو (Pashto)**: نوي ځوابونو ځای ونیو

**continueAnswers** — ⚠️ NOT reviewed
  - **English**: Continue
  - **اردو (Urdu)**: جاری رکھیں
  - **Roman Urdu**: Jaari rakhein
  - **پښتو (Pashto)**: دوام ورکړئ

**openAnswers** — ⚠️ NOT reviewed
  - **English**: Open
  - **اردو (Urdu)**: کھولیں
  - **Roman Urdu**: Kholein
  - **پښتو (Pashto)**: پرانیځئ

**fullName** — ⚠️ NOT reviewed
  - **English**: Full name
  - **اردو (Urdu)**: پورا نام
  - **Roman Urdu**: Poora naam
  - **پښتو (Pashto)**: بشپړ نوم

**email** — ⚠️ NOT reviewed
  - **English**: Email
  - **اردو (Urdu)**: ای میل
  - **Roman Urdu**: Email
  - **پښتو (Pashto)**: برېښنالیک

**mobile** — ⚠️ NOT reviewed
  - **English**: Mobile number
  - **اردو (Urdu)**: موبائل نمبر
  - **Roman Urdu**: Mobile number
  - **پښتو (Pashto)**: د ګرځنده شمېره

**emailOrMobile** — ⚠️ NOT reviewed
  - **English**: Email or mobile number
  - **اردو (Urdu)**: ای میل یا موبائل نمبر
  - **Roman Urdu**: Email ya mobile number
  - **پښتو (Pashto)**: برېښنالیک یا د ګرځنده شمېره

**password** — ⚠️ NOT reviewed
  - **English**: Password
  - **اردو (Urdu)**: پاس ورڈ
  - **Roman Urdu**: Password
  - **پښتو (Pashto)**: پټنوم

**passwordHint** — ⚠️ NOT reviewed
  - **English**: At least 12 characters.
  - **اردو (Urdu)**: کم از کم 12 حروف۔
  - **Roman Urdu**: Kam az kam 12 haroof.
  - **پښتو (Pashto)**: لږ تر لږه ۱۲ توري.

**contactHint** — ⚠️ NOT reviewed
  - **English**: Give an email, a mobile number, or both.
  - **اردو (Urdu)**: ای میل، موبائل نمبر یا دونوں دیں۔
  - **Roman Urdu**: Email, mobile number ya dono dein.
  - **پښتو (Pashto)**: برېښنالیک، ګرځنده شمېره یا دواړه ورکړئ.

**newHere** — ⚠️ NOT reviewed
  - **English**: New here? Create an account
  - **اردو (Urdu)**: نئے ہیں؟ اکاؤنٹ بنائیں
  - **Roman Urdu**: Naye hain? Account banayein
  - **پښتو (Pashto)**: نوی یاست؟ حساب جوړ کړئ

**haveAccount** — ⚠️ NOT reviewed
  - **English**: Already have an account? Sign in
  - **اردو (Urdu)**: پہلے سے اکاؤنٹ ہے؟ سائن ان کریں
  - **Roman Urdu**: Pehle se account hai? Sign in karein
  - **پښتو (Pashto)**: حساب لرئ؟ ننوځئ

**dateOfBirth** — ⚠️ NOT reviewed
  - **English**: Date of birth
  - **اردو (Urdu)**: تاریخ پیدائش
  - **Roman Urdu**: Tareekh-e-paidaish
  - **پښتو (Pashto)**: د زېږېدو نېټه

**gender** — ⚠️ NOT reviewed
  - **English**: Gender
  - **اردو (Urdu)**: جنس
  - **Roman Urdu**: Jins
  - **پښتو (Pashto)**: جنس

**female** — ⚠️ NOT reviewed
  - **English**: Female
  - **اردو (Urdu)**: خاتون
  - **Roman Urdu**: Khatoon
  - **پښتو (Pashto)**: ښځه

**male** — ⚠️ NOT reviewed
  - **English**: Male
  - **اردو (Urdu)**: مرد
  - **Roman Urdu**: Mard
  - **پښتو (Pashto)**: نارینه

**other** — ⚠️ NOT reviewed
  - **English**: Other
  - **اردو (Urdu)**: دیگر
  - **Roman Urdu**: Deegar
  - **پښتو (Pashto)**: بل

**preferNot** — ⚠️ NOT reviewed
  - **English**: Prefer not to say
  - **اردو (Urdu)**: بتانا نہیں چاہتا
  - **Roman Urdu**: Batana nahi chahta
  - **پښتو (Pashto)**: نه غواړم ووایم

**knownConditions** — ⚠️ NOT reviewed
  - **English**: Known health conditions (optional)
  - **اردو (Urdu)**: پہلے سے موجود بیماریاں (اختیاری)
  - **Roman Urdu**: Pehle se maujood bimariyan (ikhtiyari)
  - **پښتو (Pashto)**: مخکینۍ ناروغۍ (اختیاري)

**save** — ⚠️ NOT reviewed
  - **English**: Save
  - **اردو (Urdu)**: محفوظ کریں
  - **Roman Urdu**: Mehfooz karein
  - **پښتو (Pashto)**: خوندي کړئ

**saved** — ⚠️ NOT reviewed
  - **English**: Saved.
  - **اردو (Urdu)**: محفوظ ہو گیا۔
  - **Roman Urdu**: Mehfooz ho gaya.
  - **پښتو (Pashto)**: خوندي شو.

**consentTitle** — ⚠️ NOT reviewed
  - **English**: Your permission to use AI
  - **اردو (Urdu)**: اے آئی کے استعمال کی آپ کی اجازت
  - **Roman Urdu**: AI ke istemal ki aap ki ijazat
  - **پښتو (Pashto)**: د AI کارولو لپاره ستاسو اجازه

**consentGiven** — ⚠️ NOT reviewed
  - **English**: You have given your permission.
  - **اردو (Urdu)**: آپ اجازت دے چکے ہیں۔
  - **Roman Urdu**: Aap ijazat de chuke hain.
  - **پښتو (Pashto)**: تاسو اجازه ورکړې ده.

**consentNotGiven** — ⚠️ NOT reviewed
  - **English**: You have not agreed to the text below.
  - **اردو (Urdu)**: آپ نے نیچے دی گئی تحریر پر رضامندی نہیں دی۔
  - **Roman Urdu**: Aap ne neeche di gayi tehreer par razamandi nahi di.
  - **پښتو (Pashto)**: تاسو لاندې متن نه دی منلی.

**giveConsent** — ⚠️ NOT reviewed
  - **English**: I agree
  - **اردو (Urdu)**: میں متفق ہوں
  - **Roman Urdu**: Main razi hoon
  - **پښتو (Pashto)**: زه منم

**withdrawConsent** — ⚠️ NOT reviewed
  - **English**: Take back my permission
  - **اردو (Urdu)**: میری اجازت واپس لیں
  - **Roman Urdu**: Meri ijazat wapas lein
  - **پښتو (Pashto)**: زما اجازه بېرته واخلئ

**removeAccount** — ⚠️ NOT reviewed
  - **English**: Remove my account
  - **اردو (Urdu)**: میرا اکاؤنٹ ختم کریں
  - **Roman Urdu**: Mera account khatam karein
  - **پښتو (Pashto)**: زما حساب ړنګ کړئ

**removeAccountBody** — ⚠️ NOT reviewed
  - **English**: This deletes your profile, answers, reports, files, visits, doctors' notes and prescriptions for good. Coming visits are cancelled and the doctor is told. You cannot undo this. Print anything you want to keep first.
  - **اردو (Urdu)**: اس سے آپ کا پروفائل، جوابات، رپورٹس، فائلیں، اپائنٹمنٹس، ڈاکٹروں کے نوٹس اور نسخے ہمیشہ کے لیے مٹ جائیں گے۔ آنے والی اپائنٹمنٹس منسوخ ہوں گی اور ڈاکٹر کو بتا دیا جائے گا۔ یہ واپس نہیں ہو سکتا۔ جو رکھنا چاہیں پہلے پرنٹ کر لیں۔
  - **Roman Urdu**: Is se aap ka profile, jawabat, reports, files, appointments, doctors ke notes aur nuskhe hamesha ke liye mit jayenge. Aane wali appointments cancel hongi aur doctor ko bata diya jayega. Ye wapas nahi ho sakta. Jo rakhna chahein pehle print kar lein.
  - **پښتو (Pashto)**: دا به ستاسو پروفایل، ځوابونه، راپورونه، فایلونه، لیدنې، د ډاکټرانو یادښتونه او نسخې د تل لپاره ړنګې کړي. راتلونکې لیدنې به لغوه شي او ډاکټر ته به وویل شي. دا بېرته نه شي کېدای. هغه څه چې ساتل یې غواړئ لومړی چاپ کړئ.

**accountRemoved** — ⚠️ NOT reviewed
  - **English**: Your account and everything in it was deleted.
  - **اردو (Urdu)**: آپ کا اکاؤنٹ اور اس میں موجود سب کچھ مٹا دیا گیا۔
  - **Roman Urdu**: Aap ka account aur us mein maujood sab kuch mita diya gaya.
  - **پښتو (Pashto)**: ستاسو حساب او په هغه کې هر څه ړنګ شول.

**notice_patient_removed** — ⚠️ NOT reviewed
  - **English**: A patient deleted their account. Their visit with you was cancelled and the time is free again.
  - **اردو (Urdu)**: ایک مریض نے اپنا اکاؤنٹ مٹا دیا۔ آپ کے ساتھ ان کی اپائنٹمنٹ منسوخ ہو گئی اور وقت پھر خالی ہے۔
  - **Roman Urdu**: Ek mareez ne apna account mita diya. Aap ke saath un ki appointment cancel ho gayi aur waqt phir khali hai.
  - **پښتو (Pashto)**: یوه ناروغ خپل حساب ړنګ کړ. له تاسو سره یې لیدنه لغوه شوه او وخت بیا خالي دی.

**notice_report_attached** — ⚠️ NOT reviewed
  - **English**: A patient sent their answers. Please read them before the call.
  - **اردو (Urdu)**: مریض نے اپنے جوابات بھیج دیے ہیں۔ کال سے پہلے پڑھ لیں۔
  - **Roman Urdu**: Mareez ne apne jawabat bhej diye hain. Call se pehle parh lein.
  - **پښتو (Pashto)**: ناروغ خپل ځوابونه لیږلي دي. له کال مخکې یې ولولئ.

**notice_report_changed** — ⚠️ NOT reviewed
  - **English**: A patient changed the answers they sent you. Please read them again before the call.
  - **اردو (Urdu)**: مریض نے آپ کو بھیجے ہوئے جوابات بدل دیے ہیں۔ کال سے پہلے دوبارہ پڑھ لیں۔
  - **Roman Urdu**: Mareez ne aap ko bheje hue jawabat badal diye hain. Call se pehle dobara parh lein.
  - **پښتو (Pashto)**: ناروغ تاسو ته لیږلي ځوابونه بدل کړي دي. له کال مخکې یې بیا ولولئ.

**notice_appointment_booked** — ⚠️ NOT reviewed
  - **English**: A visit was booked.
  - **اردو (Urdu)**: اپائنٹمنٹ بک ہوئی۔
  - **Roman Urdu**: Appointment book hui.
  - **پښتو (Pashto)**: یوه لیدنه ونیول شوه.

**notice_appointment_cancelled** — ⚠️ NOT reviewed
  - **English**: A visit was cancelled.
  - **اردو (Urdu)**: اپائنٹمنٹ منسوخ ہوئی۔
  - **Roman Urdu**: Appointment cancel hui.
  - **پښتو (Pashto)**: یوه لیدنه لغوه شوه.

**notice_appointment_lapsed** — ⚠️ NOT reviewed
  - **English**: Your visit was not paid in time, and another patient booked it. Please book another time.
  - **اردو (Urdu)**: آپ کی اپائنٹمنٹ کی ادائیگی وقت پر نہیں ہوئی اور وہ وقت کسی اور مریض نے بک کر لیا۔ براہ کرم دوسرا وقت بک کریں۔
  - **Roman Urdu**: Aap ki appointment ki adaigi waqt par nahi hui aur woh waqt kisi aur mareez ne book kar liya. Meharbani kar ke doosra waqt book karein.
  - **پښتو (Pashto)**: ستاسو د لیدنې پیسې پر وخت ورنه کړل شوې او هغه وخت بل ناروغ ونیو. مهرباني وکړئ بل وخت ونیسئ.

**notice_appointment_rescheduled** — ⚠️ NOT reviewed
  - **English**: A visit was moved to a new time.
  - **اردو (Urdu)**: اپائنٹمنٹ کا وقت بدل گیا۔
  - **Roman Urdu**: Appointment ka waqt badal gaya.
  - **پښتو (Pashto)**: د لیدنې وخت بدل شو.

**notice_appointment_missed** — ⚠️ NOT reviewed
  - **English**: Your visit was marked as missed. You can book another time.
  - **اردو (Urdu)**: آپ کی اپائنٹمنٹ چھوٹی ہوئی لکھی گئی ہے۔ آپ دوسرا وقت بک کر سکتے ہیں۔
  - **Roman Urdu**: Aap ki appointment chhooti hui likhi gayi hai. Aap doosra waqt book kar sakte hain.
  - **پښتو (Pashto)**: ستاسو لیدنه د ورکې شوې په توګه لیکل شوې. تاسو بل وخت نیولای شئ.

**notice_prescription_issued** — ⚠️ NOT reviewed
  - **English**: A prescription is ready in your health records.
  - **اردو (Urdu)**: نسخہ آپ کے طبی ریکارڈ میں موجود ہے۔
  - **Roman Urdu**: Nuskha aap ke tibbi record mein maujood hai.
  - **پښتو (Pashto)**: نسخه ستاسو په روغتیايي ریکارډ کې شته.

**notice_prescription_withdrawn** — ⚠️ NOT reviewed
  - **English**: A prescription in your health records was withdrawn.
  - **اردو (Urdu)**: آپ کے طبی ریکارڈ کا ایک نسخہ واپس لے لیا گیا۔
  - **Roman Urdu**: Aap ke tibbi record ka ek nuskha wapas le liya gaya.
  - **پښتو (Pashto)**: ستاسو په روغتیايي ریکارډ کې یو نسخه بېرته واخیستل شوه.

**notice_other** — ⚠️ NOT reviewed
  - **English**: You have a new update.
  - **اردو (Urdu)**: آپ کے لیے ایک نئی اطلاع ہے۔
  - **Roman Urdu**: Aap ke liye ek nayi ittila hai.
  - **پښتو (Pashto)**: تاسو ته نوې خبرتیا شته.

**notice_doctor_approved** — ⚠️ NOT reviewed
  - **English**: Your doctor account is verified.
  - **اردو (Urdu)**: آپ کا ڈاکٹر اکاؤنٹ تصدیق ہو گیا ہے۔
  - **Roman Urdu**: Aap ka doctor account verify ho gaya hai.
  - **پښتو (Pashto)**: ستاسو د ډاکټر حساب تایید شو.

**notice_doctor_rejected** — ⚠️ NOT reviewed
  - **English**: Your verification was not accepted.
  - **اردو (Urdu)**: آپ کی تصدیق منظور نہیں ہوئی۔
  - **Roman Urdu**: Aap ki tasdeeq manzoor nahi hui.
  - **پښتو (Pashto)**: ستاسو تایید ونه منل شو.

**notice_doctor_suspended** — ⚠️ NOT reviewed
  - **English**: Your doctor account is suspended.
  - **اردو (Urdu)**: آپ کا ڈاکٹر اکاؤنٹ معطل ہے۔
  - **Roman Urdu**: Aap ka doctor account muattal hai.
  - **پښتو (Pashto)**: ستاسو د ډاکټر حساب ځنډول شوی.

**err_invalid_document** — ⚠️ NOT reviewed
  - **English**: This file could not be read. Choose a PDF, JPG or PNG file, or take a photo of the paper.
  - **اردو (Urdu)**: یہ فائل نہیں پڑھی جا سکی۔ PDF، JPG یا PNG فائل چنیں، یا کاغذ کی تصویر لیں۔
  - **Roman Urdu**: Ye file nahi parhi ja saki. PDF, JPG ya PNG file chunein, ya kaghaz ki tasveer lein.
  - **پښتو (Pashto)**: دا فایل ونه لوستل شو. PDF، JPG یا PNG فایل وټاکئ، یا د کاغذ انځور واخلئ.

**err_document_too_large** — ⚠️ NOT reviewed
  - **English**: This file is larger than 3 MB. Choose a smaller one, or take a photo of each page.
  - **اردو (Urdu)**: یہ فائل 3 MB سے بڑی ہے۔ چھوٹی فائل چنیں، یا ہر صفحے کی تصویر لیں۔
  - **Roman Urdu**: Ye file 3 MB se bari hai. Chhoti file chunein, ya har safhe ki tasveer lein.
  - **پښتو (Pashto)**: دا فایل له 3 MB لوی دی. کوچنی فایل وټاکئ، یا د هرې پاڼې انځور واخلئ.

**err_too_many_files** — ⚠️ NOT reviewed
  - **English**: You can keep 10 files. To add another, remove one in Health records first.
  - **اردو (Urdu)**: آپ 10 فائلیں رکھ سکتے ہیں۔ نئی فائل شامل کرنے کے لیے پہلے ”طبی ریکارڈ“ میں ایک ہٹائیں۔
  - **Roman Urdu**: Aap 10 files rakh sakte hain. Nayi file shamil karne ke liye pehle “Tibbi record” mein aik hatayein.
  - **پښتو (Pashto)**: تاسو 10 فایلونه ساتلی شئ. د نوي فایل لپاره لومړی په «روغتیايي ریکارډ» کې یو لرې کړئ.

**err_files_full** — ⚠️ NOT reviewed
  - **English**: No more files can be saved at the moment. Show the paper to the doctor during your call.
  - **اردو (Urdu)**: اس وقت مزید فائلیں محفوظ نہیں ہو سکتیں۔ کاغذ کال کے دوران ڈاکٹر کو دکھائیں۔
  - **Roman Urdu**: Is waqt mazeed files mehfooz nahi ho saktin. Kaghaz call ke dauran doctor ko dikhayein.
  - **پښتو (Pashto)**: اوس نور فایلونه نه شي خوندي کېدای. کاغذ د کال پر مهال ډاکټر ته وښایاست.

**err_server_error** — ⚠️ NOT reviewed
  - **English**: Something went wrong. Please try again.
  - **اردو (Urdu)**: کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔
  - **Roman Urdu**: Kuch ghalat ho gaya. Dobara koshish karein.
  - **پښتو (Pashto)**: یو څه غلط شول. بیا هڅه وکړئ.

**err_not_signed_in** — ⚠️ NOT reviewed
  - **English**: Please sign in again.
  - **اردو (Urdu)**: براہِ کرم دوبارہ سائن ان کریں۔
  - **Roman Urdu**: Baraye meharbani dobara sign in karein.
  - **پښتو (Pashto)**: مهرباني وکړئ بیا ننوځئ.

**err_forbidden** — ⚠️ NOT reviewed
  - **English**: You cannot do that.
  - **اردو (Urdu)**: آپ یہ نہیں کر سکتے۔
  - **Roman Urdu**: Aap ye nahi kar sakte.
  - **پښتو (Pashto)**: تاسو دا نشئ کولای.

**err_invalid_credentials** — ⚠️ NOT reviewed
  - **English**: Wrong email, mobile number or password. Please try again.
  - **اردو (Urdu)**: ای میل، موبائل نمبر یا پاس ورڈ غلط ہے۔ دوبارہ کوشش کریں۔
  - **Roman Urdu**: Email, mobile number ya password ghalat hai. Dobara koshish karein.
  - **پښتو (Pashto)**: برېښنالیک، ګرځنده شمېره یا پټنوم غلط دی. بیا هڅه وکړئ.

**err_wrong_password** — ⚠️ NOT reviewed
  - **English**: That password is not right.
  - **اردو (Urdu)**: یہ پاس ورڈ درست نہیں۔
  - **Roman Urdu**: Ye password durust nahi.
  - **پښتو (Pashto)**: دا پټنوم سم نه دی.

**err_password_needed** — ⚠️ NOT reviewed
  - **English**: Open your summary again with your password.
  - **اردو (Urdu)**: اپنا خلاصہ دوبارہ اپنے پاس ورڈ سے کھولیں۔
  - **Roman Urdu**: Apna khulasa dobara apne password se kholein.
  - **پښتو (Pashto)**: خپل لنډیز بیا په خپل پټنوم پرانیزئ.

**err_account_disabled** — ⚠️ NOT reviewed
  - **English**: This account has been turned off.
  - **اردو (Urdu)**: یہ اکاؤنٹ بند کر دیا گیا ہے۔
  - **Roman Urdu**: Ye account band kar diya gaya hai.
  - **پښتو (Pashto)**: دا حساب بند شوی دی.

**err_invalid_name** — ⚠️ NOT reviewed
  - **English**: Enter your name.
  - **اردو (Urdu)**: اپنا نام لکھیں۔
  - **Roman Urdu**: Apna naam likhein.
  - **پښتو (Pashto)**: خپل نوم ولیکئ.

**err_invalid_email** — ⚠️ NOT reviewed
  - **English**: Check the email address.
  - **اردو (Urdu)**: ای میل پتہ دیکھیں۔
  - **Roman Urdu**: Email address check karein.
  - **پښتو (Pashto)**: برېښنالیک وګورئ.

**err_invalid_mobile** — ⚠️ NOT reviewed
  - **English**: Check the mobile number.
  - **اردو (Urdu)**: موبائل نمبر دیکھیں۔
  - **Roman Urdu**: Mobile number check karein.
  - **پښتو (Pashto)**: د ګرځنده شمېره وګورئ.

**err_contact_required** — ⚠️ NOT reviewed
  - **English**: Give an email or a mobile number.
  - **اردو (Urdu)**: ای میل یا موبائل نمبر دیں۔
  - **Roman Urdu**: Email ya mobile number dein.
  - **پښتو (Pashto)**: برېښنالیک یا ګرځنده شمېره ورکړئ.

**err_weak_password** — ⚠️ NOT reviewed
  - **English**: Use at least 12 characters.
  - **اردو (Urdu)**: کم از کم 12 حروف استعمال کریں۔
  - **Roman Urdu**: Kam az kam 12 haroof istemal karein.
  - **پښتو (Pashto)**: لږ تر لږه ۱۲ توري وکاروئ.

**err_duplicate_account** — ⚠️ NOT reviewed
  - **English**: An account with these details already exists.
  - **اردو (Urdu)**: ان تفصیلات سے اکاؤنٹ پہلے سے موجود ہے۔
  - **Roman Urdu**: In tafseelat se account pehle se maujood hai.
  - **پښتو (Pashto)**: په دې معلومات حساب له مخکې شته.

**err_consent_required** — ⚠️ NOT reviewed
  - **English**: We need your permission first.
  - **اردو (Urdu)**: پہلے آپ کی اجازت ضروری ہے۔
  - **Roman Urdu**: Pehle aap ki ijazat zaroori hai.
  - **پښتو (Pashto)**: لومړی ستاسو اجازه اړینه ده.

**err_rate_limited** — ⚠️ NOT reviewed
  - **English**: Too many attempts. Wait a minute and try again.
  - **اردو (Urdu)**: بہت زیادہ کوششیں۔ ایک منٹ بعد دوبارہ کریں۔
  - **Roman Urdu**: Bohat zyada koshishein. Aik minute baad dobara karein.
  - **پښتو (Pashto)**: ډېرې هڅې. یوه دقیقه وروسته بیا هڅه وکړئ.

**err_rate_limited_later** — ⚠️ NOT reviewed
  - **English**: Try again in a few minutes.
  - **اردو (Urdu)**: چند منٹ بعد دوبارہ کوشش کریں۔
  - **Roman Urdu**: Chand minute baad dobara koshish karein.
  - **پښتو (Pashto)**: یو څو دقیقې وروسته بیا هڅه وکړئ.

**err_voice_limit** — ⚠️ NOT reviewed
  - **English**: You have used all your voice recordings for today. Please type instead, or record again tomorrow.
  - **اردو (Urdu)**: آج کی آواز کی ریکارڈنگ کی حد پوری ہو گئی ہے۔ براہِ کرم لکھ کر بتائیں، یا کل دوبارہ ریکارڈ کریں۔
  - **Roman Urdu**: Aaj ki awaaz ki recording ki had poori ho gayi hai. Baraye meharbani likh kar batayein, ya kal dobara record karein.
  - **پښتو (Pashto)**: د نن ورځې د غږ ثبتولو حد پوره شوی دی. مهرباني وکړئ ولیکئ، یا سبا بیا ثبت کړئ.

**err_consent_changed** — ⚠️ NOT reviewed
  - **English**: The text of the permission has changed. Load this page again and read the new text.
  - **اردو (Urdu)**: اجازت کی تحریر بدل گئی ہے۔ یہ صفحہ دوبارہ کھولیں اور نئی تحریر پڑھیں۔
  - **Roman Urdu**: Ijazat ki tehreer badal gayi hai. Ye safha dobara kholein aur nayi tehreer parhein.
  - **پښتو (Pashto)**: د اجازې متن بدل شوی دی. دا پاڼه بیا پرانیزئ او نوی متن ولولئ.

**err_translation_limit** — ⚠️ NOT reviewed
  - **English**: You have used all your translations for today. Try again tomorrow.
  - **اردو (Urdu)**: آج کے ترجموں کی حد پوری ہو گئی ہے۔ کل دوبارہ کوشش کریں۔
  - **Roman Urdu**: Aaj ke tarjumon ki had poori ho gayi hai. Kal dobara koshish karein.
  - **پښتو (Pashto)**: د نن ورځې د ژباړو حد پوره شوی دی. سبا بیا هڅه وکړئ.

**err_empty_description** — ⚠️ NOT reviewed
  - **English**: Type what is wrong, or press the Voice button and speak.
  - **اردو (Urdu)**: اپنا مسئلہ لکھیں، یا ’آواز‘ بٹن دبا کر بولیں۔
  - **Roman Urdu**: Apna masla likhein, ya ‘Awaaz’ button daba kar bolein.
  - **پښتو (Pashto)**: خپله ستونزه ولیکئ، یا د ’غږ‘ تڼۍ ووهئ او ووایاست.

**err_too_long** — ⚠️ NOT reviewed
  - **English**: That is too long. Please shorten it.
  - **اردو (Urdu)**: یہ بہت لمبا ہے۔ مختصر کریں۔
  - **Roman Urdu**: Ye bohat lamba hai. Mukhtasar karein.
  - **پښتو (Pashto)**: دا ډېر اوږد دی. لنډ یې کړئ.

**err_empty_answer** — ⚠️ NOT reviewed
  - **English**: Write an answer, or skip the question.
  - **اردو (Urdu)**: جواب لکھیں یا سوال چھوڑ دیں۔
  - **Roman Urdu**: Jawab likhein ya sawal chhor dein.
  - **پښتو (Pashto)**: ځواب ولیکئ یا پوښتنه پرېږدئ.

**err_stale_question** — ⚠️ NOT reviewed
  - **English**: This question was already answered. The page has been refreshed.
  - **اردو (Urdu)**: اس سوال کا جواب پہلے دیا جا چکا ہے۔
  - **Roman Urdu**: Is sawal ka jawab pehle diya ja chuka hai.
  - **پښتو (Pashto)**: دا پوښتنه له مخکې ځواب شوې ده.

**err_transcribe_failed** — ⚠️ NOT reviewed
  - **English**: The voice could not be turned into text. Please type instead.
  - **اردو (Urdu)**: آواز تحریر میں نہیں بدل سکی۔ براہِ کرم لکھیں۔
  - **Roman Urdu**: Awaz likhai mein nahi badal saki. Baraye meharbani likhein.
  - **پښتو (Pashto)**: غږ په لیکنه وانه ووښت. مهرباني وکړئ ولیکئ.

**err_read_aloud_failed** — ⚠️ NOT reviewed
  - **English**: The question could not be read aloud. Please read it on the screen.
  - **اردو (Urdu)**: سوال بول کر نہیں سنایا جا سکا۔ براہِ کرم اسے اسکرین پر پڑھیں۔
  - **Roman Urdu**: Sawal bol kar nahi sunaya ja saka. Baraye meharbani use screen par parhein.
  - **پښتو (Pashto)**: پوښتنه په غږ ونه لوستل شوه. مهرباني وکړئ په سکرین یې ولولئ.

**err_already_saved** — ⚠️ NOT reviewed
  - **English**: You already saved these answers. Open your summary to change a line.
  - **اردو (Urdu)**: آپ یہ جوابات پہلے ہی محفوظ کر چکے ہیں۔ کوئی لائن بدلنے کے لیے اپنا خلاصہ کھولیں۔
  - **Roman Urdu**: Aap ye jawabat pehle hi mehfooz kar chuke hain. Koi line badalne ke liye apna khulasa kholein.
  - **پښتو (Pashto)**: تاسو دا ځوابونه مخکې خوندي کړي دي. د کومې کرښې د بدلولو لپاره خپل لنډیز پرانیزئ.

**err_already_sent** — ⚠️ NOT reviewed
  - **English**: These answers were sent to a doctor, so they cannot be removed.
  - **اردو (Urdu)**: یہ جوابات ڈاکٹر کو بھیجے جا چکے ہیں، اس لیے ہٹائے نہیں جا سکتے۔
  - **Roman Urdu**: Ye jawabat doctor ko bheje ja chuke hain, is liye hataye nahi ja sakte.
  - **پښتو (Pashto)**: دا ځوابونه ډاکټر ته لیږل شوي دي، ځکه نه شي لرې کېدای.

**err_already_reviewed** — ⚠️ NOT reviewed
  - **English**: The doctor has already read this, so you cannot change it now.
  - **اردو (Urdu)**: ڈاکٹر یہ پڑھ چکا ہے، اب آپ اسے بدل نہیں سکتے۔
  - **Roman Urdu**: Doctor ye parh chuka hai, ab aap ise badal nahi sakte.
  - **پښتو (Pashto)**: ډاکټر دا لوستلی، اوس یې نشئ بدلولی.

**err_not_found** — ⚠️ NOT reviewed
  - **English**: That could not be found.
  - **اردو (Urdu)**: یہ نہیں ملا۔
  - **Roman Urdu**: Ye nahi mila.
  - **پښتو (Pashto)**: دا ونه موندل شو.

**err_slot_taken** — ⚠️ NOT reviewed
  - **English**: Someone else just took that time. Choose another.
  - **اردو (Urdu)**: یہ وقت ابھی کسی اور نے لے لیا۔ دوسرا منتخب کریں۔
  - **Roman Urdu**: Ye waqt abhi kisi aur ne le liya. Doosra chunein.
  - **پښتو (Pashto)**: دا وخت همدا اوس بل چا ونیو. بل وټاکئ.

**err_slot_in_past** — ⚠️ NOT reviewed
  - **English**: That time has passed.
  - **اردو (Urdu)**: وہ وقت گزر چکا ہے۔
  - **Roman Urdu**: Wo waqt guzar chuka hai.
  - **پښتو (Pashto)**: هغه وخت تېر شوی.

**err_patient_busy** — ⚠️ NOT reviewed
  - **English**: You already have a visit at that time.
  - **اردو (Urdu)**: اس وقت آپ کی اپائنٹمنٹ پہلے سے ہے۔
  - **Roman Urdu**: Is waqt aap ki appointment pehle se hai.
  - **پښتو (Pashto)**: په دې وخت مو بله لیدنه ده.

**err_doctor_not_approved** — ⚠️ NOT reviewed
  - **English**: This doctor is not available.
  - **اردو (Urdu)**: یہ ڈاکٹر دستیاب نہیں۔
  - **Roman Urdu**: Ye doctor dastyab nahi.
  - **پښتو (Pashto)**: دا ډاکټر شتون نه لري.

**err_report_already_attached** — ⚠️ NOT reviewed
  - **English**: Those answers are already with another appointment.
  - **اردو (Urdu)**: یہ جوابات دوسری اپائنٹمنٹ کے ساتھ جا چکے ہیں۔
  - **Roman Urdu**: Ye jawabat doosri appointment ke saath ja chuke hain.
  - **پښتو (Pashto)**: دا ځوابونه له بلې لیدنې سره لیږل شوي.

**err_report_not_submitted** — ⚠️ NOT reviewed
  - **English**: Send your answers first.
  - **اردو (Urdu)**: پہلے اپنے جوابات بھیجیں۔
  - **Roman Urdu**: Pehle apne jawabat bhejein.
  - **پښتو (Pashto)**: لومړی خپل ځوابونه ولیږئ.

**err_too_late_to_add_report** — ⚠️ NOT reviewed
  - **English**: It is too close to your appointment to add answers now. Tell the doctor in the call instead.
  - **اردو (Urdu)**: اپائنٹمنٹ کا وقت قریب ہے، اب جوابات شامل نہیں ہو سکتے۔ کال میں ڈاکٹر کو خود بتا دیں۔
  - **Roman Urdu**: Appointment ka waqt qareeb hai, ab jawabat shamil nahi ho sakte. Call mein doctor ko khud bata dein.
  - **پښتو (Pashto)**: د لیدنې وخت نژدې دی، اوس ځوابونه نشي زیاتیدای. په کال کې ډاکټر ته ووایاست.

**err_appointment_has_report** — ⚠️ NOT reviewed
  - **English**: This appointment already has answers sent to the doctor.
  - **اردو (Urdu)**: اس اپائنٹمنٹ کے جوابات ڈاکٹر کو پہلے ہی بھیجے جا چکے ہیں۔
  - **Roman Urdu**: Is appointment ke jawabat doctor ko pehle hi bheje ja chuke hain.
  - **پښتو (Pashto)**: دې لیدنې ته ځوابونه مخکې له مخکې ډاکټر ته لیږل شوي دي.

**err_not_confirmed** — ⚠️ NOT reviewed
  - **English**: You cannot do that for this appointment any more.
  - **اردو (Urdu)**: اس اپائنٹمنٹ پر اب یہ ممکن نہیں۔
  - **Roman Urdu**: Is appointment par ab ye mumkin nahi.
  - **پښتو (Pashto)**: په دې لیدنه اوس دا ممکن نه دي.

**err_too_late_to_reschedule** — ⚠️ NOT reviewed
  - **English**: A visit can be moved only until two hours before it.
  - **اردو (Urdu)**: وقت صرف دو گھنٹے پہلے تک بدلا جا سکتا ہے۔
  - **Roman Urdu**: Waqt sirf do ghante pehle tak badla ja sakta hai.
  - **پښتو (Pashto)**: وخت یوازې تر دوه ساعته مخکې بدلېدای شي.

**err_too_early** — ⚠️ NOT reviewed
  - **English**: The call opens ten minutes before your time.
  - **اردو (Urdu)**: کال آپ کے وقت سے دس منٹ پہلے کھلتی ہے۔
  - **Roman Urdu**: Call aap ke waqt se das minute pehle khulti hai.
  - **پښتو (Pashto)**: کال ستاسو له وخته لس دقیقې مخکې خلاصېږي.

**err_visit_completed** — ⚠️ NOT reviewed
  - **English**: This visit has ended.
  - **اردو (Urdu)**: یہ اپائنٹمنٹ ختم ہو چکی ہے۔
  - **Roman Urdu**: Ye appointment khatam ho chuki hai.
  - **پښتو (Pashto)**: دا لیدنه پای ته رسېدلې ده.

**err_visit_cancelled** — ⚠️ NOT reviewed
  - **English**: This visit was cancelled.
  - **اردو (Urdu)**: یہ اپائنٹمنٹ منسوخ ہو گئی تھی۔
  - **Roman Urdu**: Ye appointment cancel ho gayi thi.
  - **پښتو (Pashto)**: دا لیدنه لغوه شوې وه.

**err_call_over** — ⚠️ NOT reviewed
  - **English**: The time for this call has passed.
  - **اردو (Urdu)**: اس کال کا وقت گزر چکا ہے۔
  - **Roman Urdu**: Is call ka waqt guzar chuka hai.
  - **پښتو (Pashto)**: د دې کال وخت تېر شوی.

**err_report_not_reviewed** — ⚠️ NOT reviewed
  - **English**: The report must be reviewed first.
  - **اردو (Urdu)**: پہلے رپورٹ کا جائزہ ضروری ہے۔
  - **Roman Urdu**: Pehle report ka jaiza zaroori hai.
  - **پښتو (Pashto)**: لومړی باید راپور وکتل شي.

**err_invalid_date_of_birth** — ⚠️ NOT reviewed
  - **English**: Check the date of birth.
  - **اردو (Urdu)**: تاریخ پیدائش دیکھیں۔
  - **Roman Urdu**: Tareekh-e-paidaish check karein.
  - **پښتو (Pashto)**: د زېږېدو نېټه وګورئ.

**verifyTitle** — ⚠️ NOT reviewed
  - **English**: Confirm your contact
  - **اردو (Urdu)**: اپنا رابطہ تصدیق کریں
  - **Roman Urdu**: Apna rabta tasdeeq karein
  - **پښتو (Pashto)**: خپل اړیکه تایید کړئ

**verifyLead** — ⚠️ NOT reviewed
  - **English**: Enter the 6-digit code to confirm your e-mail or mobile number. You can book a doctor once this is done.
  - **اردو (Urdu)**: اپنے ای میل یا موبائل نمبر کی تصدیق کے لیے 6 ہندسوں کا کوڈ درج کریں۔ اس کے بعد آپ ڈاکٹر بُک کر سکیں گے۔
  - **Roman Urdu**: Apne email ya mobile number ki tasdeeq ke liye 6 hindson ka code darj karein. Is ke baad aap doctor book kar sakein ge.
  - **پښتو (Pashto)**: د خپل ایمیل یا موبایل شمېرې د تایید لپاره ۶ عددي کوډ ولیکئ. له دې وروسته تاسو ډاکټر ټاکلی شئ.

**sendCode** — ⚠️ NOT reviewed
  - **English**: Send me a code
  - **اردو (Urdu)**: مجھے کوڈ بھیجیں
  - **Roman Urdu**: Mujhe code bhejein
  - **پښتو (Pashto)**: ماته کوډ راولېږئ

**codeLabel** — ⚠️ NOT reviewed
  - **English**: 6-digit code
  - **اردو (Urdu)**: 6 ہندسوں کا کوڈ
  - **Roman Urdu**: 6 hindson ka code
  - **پښتو (Pashto)**: ۶ عددي کوډ

**confirm** — ⚠️ NOT reviewed
  - **English**: Confirm
  - **اردو (Urdu)**: تصدیق کریں
  - **Roman Urdu**: Tasdeeq karein
  - **پښتو (Pashto)**: تایید کړئ

**testModeCode** — ⚠️ NOT reviewed
  - **English**: Test mode: your code is
  - **اردو (Urdu)**: ٹیسٹ موڈ: آپ کا کوڈ ہے
  - **Roman Urdu**: Test mode: aap ka code hai
  - **پښتو (Pashto)**: ازمایښتي حالت: ستاسو کوډ دی

**testModeNote** — ⚠️ NOT reviewed
  - **English**: While Shifa Flow is being tested, codes are shown here. Later they will be sent to your e-mail or mobile.
  - **اردو (Urdu)**: جب تک Shifa Flow کی آزمائش ہو رہی ہے، کوڈ یہیں دکھائے جاتے ہیں۔ بعد میں یہ آپ کے ای میل یا موبائل پر بھیجے جائیں گے۔
  - **Roman Urdu**: Jab tak Shifa Flow ki azmaish ho rahi hai, code yahin dikhaye jaate hain. Baad mein ye aap ke email ya mobile par bheje jayenge.
  - **پښتو (Pashto)**: ترڅو چې Shifa Flow ازمول کیږي، کوډونه دلته ښودل کیږي. وروسته به ستاسو ایمیل یا موبایل ته ولیږل شي.

**err_verification_required** — ⚠️ NOT reviewed
  - **English**: Please confirm your e-mail or mobile number first.
  - **اردو (Urdu)**: پہلے اپنے ای میل یا موبائل نمبر کی تصدیق کریں۔
  - **Roman Urdu**: Pehle apne email ya mobile number ki tasdeeq karein.
  - **پښتو (Pashto)**: لومړی خپل ایمیل یا موبایل شمېره تایید کړئ.

**err_invalid_code** — ⚠️ NOT reviewed
  - **English**: That code is not right.
  - **اردو (Urdu)**: یہ کوڈ درست نہیں۔
  - **Roman Urdu**: Ye code durust nahi.
  - **پښتو (Pashto)**: دا کوډ سم نه دی.

**err_code_expired** — ⚠️ NOT reviewed
  - **English**: That code has expired. Ask for a new one.
  - **اردو (Urdu)**: اس کوڈ کی مدت ختم ہو گئی۔ نیا کوڈ منگوائیں۔
  - **Roman Urdu**: Is code ki muddat khatam ho gayi. Naya code mangwayein.
  - **پښتو (Pashto)**: دا کوډ پای ته ورسید. نوی کوډ وغواړئ.

**err_too_many_attempts** — ⚠️ NOT reviewed
  - **English**: Too many wrong tries. Ask for a new code.
  - **اردو (Urdu)**: بہت زیادہ غلط کوششیں۔ نیا کوڈ منگوائیں۔
  - **Roman Urdu**: Bohat zyada ghalat koshishein. Naya code mangwayein.
  - **پښتو (Pashto)**: ډېرې غلطې هڅې. نوی کوډ وغواړئ.

**err_already_verified** — ⚠️ NOT reviewed
  - **English**: Your contact is already confirmed.
  - **اردو (Urdu)**: آپ کا رابطہ پہلے ہی تصدیق شدہ ہے۔
  - **Roman Urdu**: Aap ka rabta pehle hi tasdeeq shuda hai.
  - **پښتو (Pashto)**: ستاسو اړیکه مخکې تایید شوې ده.

**visitTitle** — ⚠️ NOT reviewed
  - **English**: Your visit
  - **اردو (Urdu)**: آپ کی ملاقات
  - **Roman Urdu**: Aap ki mulaqat
  - **پښتو (Pashto)**: ستاسو لیدنه

**stepBooked** — ⚠️ NOT reviewed
  - **English**: Booked
  - **اردو (Urdu)**: بُک ہو گئی
  - **Roman Urdu**: Book ho gayi
  - **پښتو (Pashto)**: ټاکل شوې

**stepDescribe** — ⚠️ NOT reviewed
  - **English**: Describe your symptoms
  - **اردو (Urdu)**: اپنی علامات بیان کریں
  - **Roman Urdu**: Apni alamaat bayan karein
  - **پښتو (Pashto)**: خپلې نښې ووایئ

**stepReview** — ⚠️ NOT reviewed
  - **English**: Check your summary
  - **اردو (Urdu)**: اپنا خلاصہ دیکھیں
  - **Roman Urdu**: Apna khulasa dekhein
  - **پښتو (Pashto)**: خپل لنډیز وګورئ

**stepPay** — ⚠️ NOT reviewed
  - **English**: Pay
  - **اردو (Urdu)**: ادائیگی کریں
  - **Roman Urdu**: Adaigi karein
  - **پښتو (Pashto)**: پیسې ورکړئ

**stepSent** — ⚠️ NOT reviewed
  - **English**: Sent to your doctor
  - **اردو (Urdu)**: ڈاکٹر کو بھیج دیا گیا
  - **Roman Urdu**: Doctor ko bhej diya gaya
  - **پښتو (Pashto)**: ډاکټر ته ولېږل شو

**startDescribing** — ⚠️ NOT reviewed
  - **English**: Describe your symptoms
  - **اردو (Urdu)**: علامات بیان کریں
  - **Roman Urdu**: Alamaat bayan karein
  - **پښتو (Pashto)**: نښې ووایئ

**openDraft** — ⚠️ NOT reviewed
  - **English**: Open the summary
  - **اردو (Urdu)**: خلاصہ کھولیں
  - **Roman Urdu**: Khulasa kholein
  - **پښتو (Pashto)**: لنډیز پرانیزئ

**payTitle** — ⚠️ NOT reviewed
  - **English**: Pay for your appointment
  - **اردو (Urdu)**: اپنی ملاقات کی ادائیگی کریں
  - **Roman Urdu**: Apni mulaqat ki adaigi karein
  - **پښتو (Pashto)**: د خپلې لیدنې پیسې ورکړئ

**payNow** — ⚠️ NOT reviewed
  - **English**: Pay now
  - **اردو (Urdu)**: ابھی ادائیگی کریں
  - **Roman Urdu**: Abhi adaigi karein
  - **پښتو (Pashto)**: همدا اوس پیسې ورکړئ

**payFee** — ⚠️ NOT reviewed
  - **English**: Consultation fee
  - **اردو (Urdu)**: مشورے کی فیس
  - **Roman Urdu**: Mashwaray ki fees
  - **پښتو (Pashto)**: د مشورې فیس

**payBy** — ⚠️ NOT reviewed
  - **English**: Pay by {time}, Pakistan time, to keep this time.
  - **اردو (Urdu)**: یہ وقت اپنے لیے رکھنے کے لیے {time} تک ادائیگی کریں، پاکستانی وقت۔
  - **Roman Urdu**: Ye waqt apne liye rakhne ke liye {time} tak adaigi karein, Pakistan ka waqt.
  - **پښتو (Pashto)**: د دې وخت د ساتلو لپاره تر {time} پورې پیسې ورکړئ، د پاکستان وخت.

**payLate** — ⚠️ NOT reviewed
  - **English**: This visit is not paid yet, so other patients can now book its time. Pay now to keep it.
  - **اردو (Urdu)**: اس ملاقات کی ادائیگی ابھی نہیں ہوئی، اس لیے اب دوسرے مریض یہ وقت بک کر سکتے ہیں۔ اسے رکھنے کے لیے ابھی ادائیگی کریں۔
  - **Roman Urdu**: Is mulaqat ki adaigi abhi nahi hui, is liye ab doosre mareez ye waqt book kar sakte hain. Ise rakhne ke liye abhi adaigi karein.
  - **پښتو (Pashto)**: د دې لیدنې پیسې لا نه دي ورکړل شوې، نو اوس نور ناروغان دا وخت نیولای شي. د ساتلو لپاره یې همدا اوس پیسې ورکړئ.

**payTestMode** — ⚠️ NOT reviewed
  - **English**: Demo payment: no real money is taken.
  - **اردو (Urdu)**: ڈیمو ادائیگی: کوئی حقیقی رقم نہیں لی جاتی۔
  - **Roman Urdu**: Demo adaigi: koi haqeeqi raqam nahi li jaati.
  - **پښتو (Pashto)**: ازمایښتي تادیه: هېڅ ریښتینې پیسې نه اخیستل کیږي.

**payFirst** — ⚠️ NOT reviewed
  - **English**: Your doctor receives your report only after you pay.
  - **اردو (Urdu)**: ادائیگی کے بعد ہی آپ کی رپورٹ ڈاکٹر کو ملتی ہے۔
  - **Roman Urdu**: Adaigi ke baad hi aap ki report doctor ko milti hai.
  - **پښتو (Pashto)**: ستاسو راپور یوازې له پیسو ورکولو وروسته ډاکټر ته رسیږي.

**paid** — ⚠️ NOT reviewed
  - **English**: Paid
  - **اردو (Urdu)**: ادائیگی ہو گئی
  - **Roman Urdu**: Adaigi ho gayi
  - **پښتو (Pashto)**: پیسې ورکړل شوې

**paidDone** — ⚠️ NOT reviewed
  - **English**: Paid. Your report has gone to your doctor.
  - **اردو (Urdu)**: ادائیگی ہو گئی۔ آپ کی رپورٹ ڈاکٹر کو بھیج دی گئی۔
  - **Roman Urdu**: Adaigi ho gayi. Aap ki report doctor ko bhej di gayi.
  - **پښتو (Pashto)**: پیسې ورکړل شوې. ستاسو راپور ډاکټر ته ولېږل شو.

**processDone** — ⚠️ NOT reviewed
  - **English**: Process completed
  - **اردو (Urdu)**: عمل مکمل ہو گیا
  - **Roman Urdu**: Amal mukammal ho gaya
  - **پښتو (Pashto)**: پروسه بشپړه شوه

**waitForVisit** — ⚠️ NOT reviewed
  - **English**: Now wait for your appointment
  - **اردو (Urdu)**: اب اپنی ملاقات کے وقت کا انتظار کریں
  - **Roman Urdu**: Ab apni mulaqat ke waqt ka intezar karein
  - **پښتو (Pashto)**: اوس د خپلې لیدنې وخت ته انتظار وکړئ

**notice_appointment_paid** — ⚠️ NOT reviewed
  - **English**: A visit was paid for.
  - **اردو (Urdu)**: ایک ملاقات کی ادائیگی ہو گئی۔
  - **Roman Urdu**: Ek mulaqat ki adaigi ho gayi.
  - **پښتو (Pashto)**: د یوې لیدنې پیسې ورکړل شوې.

**err_payment_required** — ⚠️ NOT reviewed
  - **English**: The patient has not paid yet.
  - **اردو (Urdu)**: مریض نے ابھی ادائیگی نہیں کی۔
  - **Roman Urdu**: Mareez ne abhi adaigi nahi ki.
  - **پښتو (Pashto)**: ناروغ تر اوسه پیسې نه دي ورکړي.

**err_consent_withdrawn** — ⚠️ NOT reviewed
  - **English**: There is no permission from the patient now, so nothing more is sent to the translation service.
  - **اردو (Urdu)**: اس وقت مریض کی اجازت موجود نہیں، اس لیے ترجمے کی سروس کو مزید کچھ نہیں بھیجا جاتا۔
  - **Roman Urdu**: Is waqt mareez ki ijazat maujood nahi, is liye tarjume ki service ko mazeed kuch nahi bheja jata.
  - **پښتو (Pashto)**: اوس د ناروغ اجازه نشته، ځکه د ژباړې خدمت ته نور څه نه لېږل کېږي.

**err_translation_failed** — ⚠️ NOT reviewed
  - **English**: The translation did not work now. Please try again later.
  - **اردو (Urdu)**: ابھی ترجمہ نہیں ہو سکا۔ براہِ کرم بعد میں دوبارہ کوشش کریں۔
  - **Roman Urdu**: Abhi tarjuma nahi ho saka. Baraye meharbani baad mein dobara koshish karein.
  - **پښتو (Pashto)**: اوس ژباړه ونه شوه. مهرباني وکړئ وروسته بیا هڅه وکړئ.

**err_payment_failed** — ⚠️ NOT reviewed
  - **English**: The payment did not go through. Please try again.
  - **اردو (Urdu)**: ادائیگی نہیں ہو سکی۔ دوبارہ کوشش کریں۔
  - **Roman Urdu**: Adaigi nahi ho saki. Dobara koshish karein.
  - **پښتو (Pashto)**: تادیه ونه شوه. بیا هڅه وکړئ.

**err_already_paid** — ⚠️ NOT reviewed
  - **English**: This visit is already paid.
  - **اردو (Urdu)**: اس ملاقات کی ادائیگی ہو چکی ہے۔
  - **Roman Urdu**: Is mulaqat ki adaigi ho chuki hai.
  - **پښتو (Pashto)**: د دې لیدنې پیسې مخکې ورکړل شوې دي.

**err_payment_not_found** — ⚠️ NOT reviewed
  - **English**: That payment was not found.
  - **اردو (Urdu)**: یہ ادائیگی نہیں ملی۔
  - **Roman Urdu**: Ye adaigi nahi mili.
  - **پښتو (Pashto)**: دا تادیه ونه موندل شوه.

**blockAnswersTitle** — ⚠️ NOT reviewed
  - **English**: Questions and answers
  - **اردو (Urdu)**: سوالات اور جوابات
  - **Roman Urdu**: Sawalat aur jawabat
  - **پښتو (Pashto)**: پوښتنې او ځوابونه

**blockAnswersHint** — ⚠️ NOT reviewed
  - **English**: Only what you told us. Nothing here is a diagnosis.
  - **اردو (Urdu)**: صرف وہ جو آپ نے بتایا۔ اس میں کوئی تشخیص نہیں۔
  - **Roman Urdu**: Sirf wo jo aap ne bataya. Is mein koi tashkhees nahi.
  - **پښتو (Pashto)**: یوازې هغه چې تاسو ویلي. دلته هېڅ تشخیص نشته.

**blockWordsTitle** — ⚠️ NOT reviewed
  - **English**: Your own words
  - **اردو (Urdu)**: آپ کے اپنے الفاظ
  - **Roman Urdu**: Aap ke apne alfaaz
  - **پښتو (Pashto)**: ستاسو خپلې خبرې

**blockWordsHint** — ⚠️ NOT reviewed
  - **English**: Exactly as you wrote or said them. The marked parts are used above.
  - **اردو (Urdu)**: بالکل ویسے جیسے آپ نے لکھے یا کہے۔ نشان لگے حصے اوپر استعمال ہوئے ہیں۔
  - **Roman Urdu**: Bilkul waise jaise aap ne likhe ya kahe. Nishan lage hisse upar istemal hue hain.
  - **پښتو (Pashto)**: په همغه ډول چې تاسو ولیکلې یا وویلې. نښه شوې برخې پورته کارول شوې دي.

**notMentioned** — ⚠️ NOT reviewed
  - **English**: Not mentioned
  - **اردو (Urdu)**: ذکر نہیں کیا
  - **Roman Urdu**: Zikr nahi kiya
  - **پښتو (Pashto)**: نه دی یاد شوی

**logAccountCreated** — ⚠️ NOT reviewed
  - **English**: Account created. Your log starts here.
  - **اردو (Urdu)**: اکاؤنٹ بنا۔ آپ کا ریکارڈ یہاں سے شروع ہوتا ہے۔
  - **Roman Urdu**: Account bana. Aap ka record yahan se shuru hota hai.
  - **پښتو (Pashto)**: حساب جوړ شو. ستاسو ریکارډ له دې ځایه پیلیږي.

## Sign-off

This page was generated from the bank at version **2026.12-pilot.3**. Content is pinned by tests (`src/packages/clinical-protocol/tests`), so whatever a clinician approves here must still be present at merge time — raise BANK_VERSION and re-sign if content changes.

| Locale | Questions + rules | Patient copy | Reviewer name | Date | Notes |
| --- | --- | --- | --- | --- | --- |
| English | ☐ | ☐ | |
| اردو (Urdu) | ☐ | ☐ | |
| Roman Urdu | ☐ | ☐ | |
| پښتو (Pashto) | ☐ | ☐ | |

