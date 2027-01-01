# Shifa Flow protocol review sheet

> The product was called HealthFlow when this sheet was written. The texts below are kept as they were reviewed.

**Question bank version:** 2026.10-pilot.1
**Consent version:** mvp-2026-12-17
**Current review state:** reviewed by `Dr. Sara Malik` at 2026-10-24, locales signed off: en, ur, roman_ur
**Review note:** English, Roman Urdu and Urdu question and safety copy signed off by the reviewer above for this bank version. Pashto still needs a native-speaker review. The intake template (added 2026-12-17) reuses general-bank questions, but the set and its use for every patient have no clinical sign-off. Every interface string in src/i18n/app.ts (added 2026-12-17) is UNREVIEWED in all four locales, including the consent wording.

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
  - **English**: HealthFlow is not an emergency service.
  - **اردو (Urdu)**: HealthFlow ہنگامی سروس نہیں ہے۔
  - **Roman Urdu**: HealthFlow emergency service nahi hai.
  - **پښتو (Pashto)**: HealthFlow بیړنی خدمت نه دی.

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
  - **English**: AI symptom intake
  - **اردو (Urdu)**: اے آئی سے علامات کا خلاصہ
  - **Roman Urdu**: AI se alamaat ka khulasa
  - **پښتو (Pashto)**: د نښو لنډیز

**serviceIntakeLead** — ⚠️ NOT reviewed
  - **English**: Prepare a report for your doctor
  - **اردو (Urdu)**: ڈاکٹر کے لیے رپورٹ بنائیں
  - **Roman Urdu**: Doctor ke liye report banayein
  - **پښتو (Pashto)**: د ډاکټر لپاره راپور جوړ کړئ

**serviceIntakeAction** — ⚠️ NOT reviewed
  - **English**: Start intake
  - **اردو (Urdu)**: شروع کریں
  - **Roman Urdu**: Shuru karein
  - **پښتو (Pashto)**: پیل کړئ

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
  - **English**: Browse by specialty
  - **اردو (Urdu)**: شعبے کے لحاظ سے تلاش کریں
  - **Roman Urdu**: Shobay ke hisaab se dhoondein
  - **پښتو (Pashto)**: د څانګې له مخې لټون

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
  - **English**: All specialties
  - **اردو (Urdu)**: تمام شعبے
  - **Roman Urdu**: Tamam shobay
  - **پښتو (Pashto)**: ټولې څانګې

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
  - **English**: Qualifications
  - **اردو (Urdu)**: تعلیمی قابلیت
  - **Roman Urdu**: Taleemi qabliyat
  - **پښتو (Pashto)**: زده کړې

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
  - **English**: Registration number
  - **اردو (Urdu)**: رجسٹریشن نمبر
  - **Roman Urdu**: Registration number
  - **پښتو (Pashto)**: د راجسټریشن شمېره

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

**attachReport** — ⚠️ NOT reviewed
  - **English**: Attach my submitted symptom report
  - **اردو (Urdu)**: میری جمع کرائی گئی رپورٹ ساتھ لگائیں
  - **Roman Urdu**: Meri jama karayi hui report saath lagayein
  - **پښتو (Pashto)**: زما لیږل شوی راپور ورسره ونښلوئ

**prepareReportFirst** — ⚠️ NOT reviewed
  - **English**: Prepare a symptom report first
  - **اردو (Urdu)**: پہلے علامات کی رپورٹ بنائیں
  - **Roman Urdu**: Pehle alamaat ki report banayein
  - **پښتو (Pashto)**: لومړی د نښو راپور جوړ کړئ

**booked** — ⚠️ NOT reviewed
  - **English**: Your visit is booked.
  - **اردو (Urdu)**: آپ کا وقت بک ہو گیا ہے۔
  - **Roman Urdu**: Aap ka waqt book ho gaya hai.
  - **پښتو (Pashto)**: ستاسو وخت ونیول شو.

**signInToBook** — ⚠️ NOT reviewed
  - **English**: Sign in to book
  - **اردو (Urdu)**: بک کرنے کے لیے سائن ان کریں
  - **Roman Urdu**: Book karne ke liye sign in karein
  - **پښتو (Pashto)**: د وخت نیولو لپاره ننوځئ

**intakeTitle** — ⚠️ NOT reviewed
  - **English**: Symptom intake
  - **اردو (Urdu)**: علامات کا اندراج
  - **Roman Urdu**: Alamaat ka indraj
  - **پښتو (Pashto)**: د نښو ثبت

**intakeLead** — ⚠️ NOT reviewed
  - **English**: Tell us what is wrong in your own words. You can check and change everything before it is sent. This does not diagnose or suggest medicines.
  - **اردو (Urdu)**: اپنے الفاظ میں بتائیں کہ کیا مسئلہ ہے۔ بھیجنے سے پہلے آپ سب کچھ دیکھ اور بدل سکتے ہیں۔ یہ تشخیص یا دوا تجویز نہیں کرتا۔
  - **Roman Urdu**: Apne alfaz mein batayein ke kya masla hai. Bhejne se pehle aap sab kuch dekh aur badal sakte hain. Ye diagnosis ya dawa tajweez nahi karta.
  - **پښتو (Pashto)**: په خپلو ټکو کې ووایاست چې څه ستونزه ده. له لیږلو مخکې هر څه کتلی او بدلولی شئ. دا تشخیص یا درمل نه وړاندیزوي.

**ownWords** — ⚠️ NOT reviewed
  - **English**: In your own words
  - **اردو (Urdu)**: آپ کے اپنے الفاظ
  - **Roman Urdu**: Aap ke apne alfaz
  - **پښتو (Pashto)**: ستاسو په خپلو ټکو

**keyExcerpts** — ⚠️ NOT reviewed
  - **English**: Key excerpts
  - **اردو (Urdu)**: اہم اقتباسات
  - **Roman Urdu**: Aham iqtibasat
  - **پښتو (Pashto)**: مهمې برخې

**expandedSummary** — ⚠️ NOT reviewed
  - **English**: Expanded summary
  - **اردو (Urdu)**: تفصیلی خلاصہ
  - **Roman Urdu**: Tafseeli khulasa
  - **پښتو (Pashto)**: تفصیلي لنډیز

**describePlaceholder** — ⚠️ NOT reviewed
  - **English**: Example: I have had a headache for two days. I take no medicines.
  - **اردو (Urdu)**: مثال: مجھے دو دن سے سر درد ہے۔ میں کوئی دوا نہیں لیتا۔
  - **Roman Urdu**: Misaal: mujhe do din se sar dard hai. Main koi dawa nahi leta.
  - **پښتو (Pashto)**: بېلګه: له دوو ورځو راهیسې مې سر درد کوي. هېڅ درمل نه کاروم.

**dictate** — ⚠️ NOT reviewed
  - **English**: Dictate
  - **اردو (Urdu)**: بول کر لکھوائیں
  - **Roman Urdu**: Bol kar likhwayein
  - **پښتو (Pashto)**: په غږ ولیکئ

**stopRecording** — ⚠️ NOT reviewed
  - **English**: Stop recording
  - **اردو (Urdu)**: ریکارڈنگ روکیں
  - **Roman Urdu**: Recording rokein
  - **پښتو (Pashto)**: ثبت ودروئ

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
  - **English**: I agree that HealthFlow may use AI to organise what I write or say into a report, and may share that report with the doctor I book. I can withdraw this in my profile.
  - **اردو (Urdu)**: میں متفق ہوں کہ HealthFlow میری لکھی یا کہی ہوئی بات کو اے آئی کی مدد سے رپورٹ میں ترتیب دے اور وہ رپورٹ میرے منتخب کردہ ڈاکٹر کو دکھائے۔ میں اپنے پروفائل سے یہ رضامندی واپس لے سکتا ہوں۔
  - **Roman Urdu**: Main razi hoon ke HealthFlow meri likhi ya kahi baat ko AI ki madad se report mein tarteeb de aur wo report mere chune hue doctor ko dikhaye. Main apne profile se ye razamandi wapas le sakta hoon.
  - **پښتو (Pashto)**: زه منم چې HealthFlow زما لیکلې یا ویلې خبرې د AI په مرسته په راپور کې ترتیب کړي او هغه راپور زما ټاکلي ډاکټر ته وښيي. زه دا رضایت له خپل پروفایل څخه بېرته اخیستلی شم.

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

**nothingPickedYet** — ⚠️ NOT reviewed
  - **English**: Nothing picked out yet.
  - **اردو (Urdu)**: ابھی کچھ منتخب نہیں ہوا۔
  - **Roman Urdu**: Abhi kuch muntakhib nahi hua.
  - **پښتو (Pashto)**: تر اوسه څه نه دي ټاکل شوي.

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
  - **English**: Review extracted details
  - **اردو (Urdu)**: نکالی گئی تفصیل دیکھیں
  - **Roman Urdu**: Nikali gayi tafseel dekhein
  - **پښتو (Pashto)**: ایستل شوي معلومات وګورئ

**summaryWaiting** — ⚠️ NOT reviewed
  - **English**: Your summary appears here when the questions are done.
  - **اردو (Urdu)**: سوالات مکمل ہونے پر خلاصہ یہاں نظر آئے گا۔
  - **Roman Urdu**: Sawalat mukammal hone par khulasa yahan nazar aayega.
  - **پښتو (Pashto)**: له پوښتنو وروسته به لنډیز دلته ښکاره شي.

**startAgain** — ⚠️ NOT reviewed
  - **English**: Start again
  - **اردو (Urdu)**: دوبارہ شروع کریں
  - **Roman Urdu**: Dobara shuru karein
  - **پښتو (Pashto)**: بیا پیل کړئ

**reportTitle** — ⚠️ NOT reviewed
  - **English**: Your symptom report
  - **اردو (Urdu)**: آپ کی علامات کی رپورٹ
  - **Roman Urdu**: Aap ki alamaat ki report
  - **پښتو (Pashto)**: ستاسو د نښو راپور

**reportLead** — ⚠️ NOT reviewed
  - **English**: Check each line. Correct anything that is wrong, then submit. Your doctor sees your latest version.
  - **اردو (Urdu)**: ہر سطر دیکھیں۔ غلطی درست کریں، پھر جمع کرائیں۔ ڈاکٹر آپ کا تازہ ترین نسخہ دیکھے گا۔
  - **Roman Urdu**: Har line dekhein. Ghalti durust karein, phir submit karein. Doctor aap ka taaza version dekhega.
  - **پښتو (Pashto)**: هره کرښه وګورئ. غلطي سمه کړئ، بیا یې ولیږئ. ډاکټر به ستاسو وروستۍ بڼه وویني.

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

**whatYouSaid** — ⚠️ NOT reviewed
  - **English**: What you said
  - **اردو (Urdu)**: آپ نے جو کہا
  - **Roman Urdu**: Aap ne jo kaha
  - **پښتو (Pashto)**: تاسو چې څه وویل

**submitReport** — ⚠️ NOT reviewed
  - **English**: Submit report
  - **اردو (Urdu)**: رپورٹ جمع کرائیں
  - **Roman Urdu**: Report submit karein
  - **پښتو (Pashto)**: راپور ولیږئ

**saveChanges** — ⚠️ NOT reviewed
  - **English**: Save changes
  - **اردو (Urdu)**: تبدیلیاں محفوظ کریں
  - **Roman Urdu**: Tabdeeliyan mehfooz karein
  - **پښتو (Pashto)**: بدلونونه خوندي کړئ

**submitted** — ⚠️ NOT reviewed
  - **English**: Your report was submitted.
  - **اردو (Urdu)**: آپ کی رپورٹ جمع ہو گئی ہے۔
  - **Roman Urdu**: Aap ki report jama ho gayi hai.
  - **پښتو (Pashto)**: ستاسو راپور ولیږل شو.

**findDoctorWithReport** — ⚠️ NOT reviewed
  - **English**: Book a doctor with this report
  - **اردو (Urdu)**: اس رپورٹ کے ساتھ ڈاکٹر بک کریں
  - **Roman Urdu**: Is report ke saath doctor book karein
  - **پښتو (Pashto)**: په دې راپور ډاکټر ونیسئ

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

**viewReport** — ⚠️ NOT reviewed
  - **English**: View report
  - **اردو (Urdu)**: رپورٹ دیکھیں
  - **Roman Urdu**: Report dekhein
  - **پښتو (Pashto)**: راپور وګورئ

**reschedule** — ⚠️ NOT reviewed
  - **English**: Reschedule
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
  - **English**: Not yet reviewed by doctor
  - **اردو (Urdu)**: ڈاکٹر نے ابھی نہیں دیکھا
  - **Roman Urdu**: Doctor ne abhi nahi dekha
  - **پښتو (Pashto)**: ډاکټر لا نه دی کتلی

**reviewed** — ⚠️ NOT reviewed
  - **English**: Reviewed by doctor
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

**leaveCall** — ⚠️ NOT reviewed
  - **English**: Leave call
  - **اردو (Urdu)**: کال چھوڑیں
  - **Roman Urdu**: Call chhorein
  - **پښتو (Pashto)**: کال پرېږدئ

**noMedia** — ⚠️ NOT reviewed
  - **English**: Camera or microphone access was refused.
  - **اردو (Urdu)**: کیمرے یا مائیکروفون کی اجازت نہیں ملی۔
  - **Roman Urdu**: Camera ya microphone ki ijazat nahi mili.
  - **پښتو (Pashto)**: کمرې یا مایکروفون ته اجازه ورنه کړل شوه.

**recordsLead** — ⚠️ NOT reviewed
  - **English**: Completed visits, with their report, notes and prescription.
  - **اردو (Urdu)**: مکمل شدہ اپائنٹمنٹس، ان کی رپورٹ، نوٹس اور نسخہ۔
  - **Roman Urdu**: Mukammal appointments, un ki report, notes aur nuskha.
  - **پښتو (Pashto)**: بشپړې لیدنې، له راپور، یادښتونو او نسخې سره.

**noRecords** — ⚠️ NOT reviewed
  - **English**: Nothing here yet. Records appear after a completed visit.
  - **اردو (Urdu)**: ابھی کچھ نہیں۔ مکمل اپائنٹمنٹ کے بعد ریکارڈ یہاں آئے گا۔
  - **Roman Urdu**: Abhi kuch nahi. Mukammal appointment ke baad record yahan aayega.
  - **پښتو (Pashto)**: تر اوسه هېڅ نشته. له بشپړې لیدنې وروسته ریکارډ دلته راځي.

**doctorNotes** — ⚠️ NOT reviewed
  - **English**: Doctor's notes
  - **اردو (Urdu)**: ڈاکٹر کے نوٹس
  - **Roman Urdu**: Doctor ke notes
  - **پښتو (Pashto)**: د ډاکټر یادښتونه

**assessment** — ⚠️ NOT reviewed
  - **English**: Doctor's assessment
  - **اردو (Urdu)**: ڈاکٹر کا جائزہ
  - **Roman Urdu**: Doctor ka jaiza
  - **پښتو (Pashto)**: د ډاکټر ارزونه

**followUp** — ⚠️ NOT reviewed
  - **English**: Follow-up
  - **اردو (Urdu)**: اگلی ہدایات
  - **Roman Urdu**: Agli hidayaat
  - **پښتو (Pashto)**: وروستۍ لارښوونې

**prescription** — ⚠️ NOT reviewed
  - **English**: Prescription
  - **اردو (Urdu)**: نسخہ
  - **Roman Urdu**: Nuskha
  - **پښتو (Pashto)**: نسخه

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
  - **English**: Frequency
  - **اردو (Urdu)**: کتنی بار
  - **Roman Urdu**: Kitni baar
  - **پښتو (Pashto)**: څو ځله

**duration** — ⚠️ NOT reviewed
  - **English**: Duration
  - **اردو (Urdu)**: مدت
  - **Roman Urdu**: Muddat
  - **پښتو (Pashto)**: موده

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
  - **English**: AI processing consent
  - **اردو (Urdu)**: اے آئی استعمال کی رضامندی
  - **Roman Urdu**: AI istemal ki razamandi
  - **پښتو (Pashto)**: د AI د کارولو رضایت

**consentGiven** — ⚠️ NOT reviewed
  - **English**: You have given consent.
  - **اردو (Urdu)**: آپ رضامندی دے چکے ہیں۔
  - **Roman Urdu**: Aap razamandi de chuke hain.
  - **پښتو (Pashto)**: تاسو رضایت ورکړی دی.

**consentNotGiven** — ⚠️ NOT reviewed
  - **English**: You have not given consent.
  - **اردو (Urdu)**: آپ نے رضامندی نہیں دی۔
  - **Roman Urdu**: Aap ne razamandi nahi di.
  - **پښتو (Pashto)**: تاسو رضایت نه دی ورکړی.

**withdrawConsent** — ⚠️ NOT reviewed
  - **English**: Withdraw consent
  - **اردو (Urdu)**: رضامندی واپس لیں
  - **Roman Urdu**: Razamandi wapas lein
  - **پښتو (Pashto)**: رضایت بېرته واخلئ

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

**notice_appointment_rescheduled** — ⚠️ NOT reviewed
  - **English**: A visit was moved to a new time.
  - **اردو (Urdu)**: اپائنٹمنٹ کا وقت بدل گیا۔
  - **Roman Urdu**: Appointment ka waqt badal gaya.
  - **پښتو (Pashto)**: د لیدنې وخت بدل شو.

**notice_prescription_issued** — ⚠️ NOT reviewed
  - **English**: A prescription is ready in your health records.
  - **اردو (Urdu)**: نسخہ آپ کے طبی ریکارڈ میں موجود ہے۔
  - **Roman Urdu**: Nuskha aap ke tibbi record mein maujood hai.
  - **پښتو (Pashto)**: نسخه ستاسو په روغتیايي ریکارډ کې شته.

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
  - **English**: The details do not match an account.
  - **اردو (Urdu)**: تفصیل کسی اکاؤنٹ سے نہیں ملتی۔
  - **Roman Urdu**: Tafseel kisi account se nahi milti.
  - **پښتو (Pashto)**: معلومات له هېڅ حساب سره سمون نه خوري.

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
  - **English**: Your consent is needed first.
  - **اردو (Urdu)**: پہلے آپ کی رضامندی ضروری ہے۔
  - **Roman Urdu**: Pehle aap ki razamandi zaroori hai.
  - **پښتو (Pashto)**: لومړی ستاسو رضایت اړین دی.

**err_rate_limited** — ⚠️ NOT reviewed
  - **English**: Too many attempts. Wait a minute and try again.
  - **اردو (Urdu)**: بہت زیادہ کوششیں۔ ایک منٹ بعد دوبارہ کریں۔
  - **Roman Urdu**: Bohat zyada koshishein. Aik minute baad dobara karein.
  - **پښتو (Pashto)**: ډېرې هڅې. یوه دقیقه وروسته بیا هڅه وکړئ.

**err_empty_description** — ⚠️ NOT reviewed
  - **English**: Write or dictate what is wrong.
  - **اردو (Urdu)**: لکھیں یا بول کر بتائیں کہ کیا مسئلہ ہے۔
  - **Roman Urdu**: Likhein ya bol kar batayein ke kya masla hai.
  - **پښتو (Pashto)**: ولیکئ یا ووایاست چې څه ستونزه ده.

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

**err_already_reviewed** — ⚠️ NOT reviewed
  - **English**: The doctor has reviewed this report, so it can no longer be changed.
  - **اردو (Urdu)**: ڈاکٹر رپورٹ دیکھ چکا ہے، اب تبدیلی نہیں ہو سکتی۔
  - **Roman Urdu**: Doctor report dekh chuka hai, ab tabdeeli nahi ho sakti.
  - **پښتو (Pashto)**: ډاکټر راپور کتلی، اوس نه بدلېږي.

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
  - **English**: That report is already attached to another visit.
  - **اردو (Urdu)**: یہ رپورٹ دوسری اپائنٹمنٹ سے جڑی ہے۔
  - **Roman Urdu**: Ye report doosri appointment se juri hai.
  - **پښتو (Pashto)**: دا راپور له بلې لیدنې سره تړلی دی.

**err_report_not_submitted** — ⚠️ NOT reviewed
  - **English**: Submit the report before attaching it.
  - **اردو (Urdu)**: لگانے سے پہلے رپورٹ جمع کرائیں۔
  - **Roman Urdu**: Lagane se pehle report submit karein.
  - **پښتو (Pashto)**: له نښلولو مخکې راپور ولیږئ.

**err_not_confirmed** — ⚠️ NOT reviewed
  - **English**: This visit is no longer open for that.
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

## Sign-off

This page was generated from the bank at version **2026.10-pilot.1**. Content is pinned by tests (`src/packages/clinical-protocol/tests`), so whatever a clinician approves here must still be present at merge time — raise BANK_VERSION and re-sign if content changes.

| Locale | Questions + rules | Patient copy | Reviewer name | Date | Notes |
| --- | --- | --- | --- | --- | --- |
| English | ☐ | ☐ | |
| اردو (Urdu) | ☐ | ☐ | |
| Roman Urdu | ☐ | ☐ | |
| پښتو (Pashto) | ☐ | ☐ | |

