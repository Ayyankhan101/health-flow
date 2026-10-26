# Healthflow protocol review sheet

**Question bank version:** 2026.10-pilot.1
**Consent version:** pilot-2026-10-23
**Current review state:** reviewed by `Dr. Ayesha Khan` at 2026-10-24, locales signed off: en, ur, roman_ur
**Review note:** English, Roman Urdu and Urdu signed off by the reviewer above for this bank version. Pashto still needs a native-speaker review before the Pashto voice flag is enabled. Unreviewed additions (marked UNREVIEWED on the sheet): the voice-gate, stop-interview and patient status strings added 2026-10-25, and the patient first-run intro strings (introSteps, introNext, introSkip, introDone, introOpen) added the same day — they carry no sign-off until the reviewer approves them.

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
## Patient consent copy (shown before any recording)

Consent points per locale:

**English**
  1. You will answer questions in your own words, by speaking or typing.
  2. Your answers become a report that only your doctor at this clinic can read.
  3. You can skip a question, or stop at any time.
  4. If your answers suggest an emergency, we will ask you to seek emergency care immediately.

**اردو (Urdu)**
  1. آپ اپنے الفاظ میں جواب دیں، بول کر یا لکھ کر۔
  2. آپ کے جوابات سے ایک رپورٹ بنتی ہے جو صرف اسی کلینک کے آپ کے ڈاکٹر دیکھ سکتے ہیں۔
  3. آپ کوئی سوال چھوڑ سکتے ہیں، یا کسی بھی وقت رک سکتے ہیں۔
  4. اگر جوابات سے ایمرجنسی کا اندیشہ ہو تو ہم آپ کو فوراً ایمرجنسی دیکھ بھال لینے کو کہیں گے۔

**Roman Urdu**
  1. Aap apne alfaz mein jawab dein, bol kar ya likh kar.
  2. Aap ke jawabat se ek report banti hai jo sirf is clinic ke aap ke doctor dekh sakte hain.
  3. Aap koi sawal skip kar sakte hain, ya kabhi bhi rok sakte hain.
  4. Agar jawabat se emergency ka andesha ho, to hum aap ko foran emergency care lene ko kahenge.

**پښتو (Pashto)**
  1. خپل ځوابونه په خپلو الفاظو ورکړئ، په وینا یا لیکلو.
  2. ستاسو ځوابونه یو راپور جوړوي چې یوازې همدې کلینیک کې ستاسو ډاکټر لوستلای شي.
  3. تاسو کولای شئ یوه پوښتنه پرېږدئ، یا هر وخت ودروئ.
  4. که ستاسو ځوابونه بیړنۍ حالت وښیي، موږ به تاسو ته ووایو چې سمدلاسه بیړنۍ پاملرنه ترلاسه کړئ.

Other consent-screen strings:

**consentTitle**
- **English**: Before we start
- **اردو (Urdu)**: شروع کرنے سے پہلے
- **Roman Urdu**: Shuru karne se pehle
- **پښتو (Pashto)**: تر پیل مخکې

**consentIntro**
- **English**: Healthflow asks about your health problem before your appointment and writes a summary for your doctor. It is not a doctor, and it does not diagnose or prescribe.
- **اردو (Urdu)**: Healthflow آپ کی ملاقات سے پہلے آپ کی تکلیف کے بارے میں پوچھتا ہے اور ڈاکٹر کے لیے خلاصہ بناتا ہے۔ یہ ڈاکٹر نہیں ہے، نہ تشخیص کرتا ہے اور نہ دوا بتاتا ہے۔
- **Roman Urdu**: Healthflow aap ki appointment se pehle aap ki takleef ke bare mein poochta hai aur doctor ke liye khulasa banata hai. Ye doctor nahi hai, na diagnosis karta hai aur na dawa batata hai.
- **پښتو (Pashto)**: Healthflow ستاسو د کتنې مخکې ستاسو د ستونزې په اړه پوښتنې کوي او ستاسو د ډاکټر لپاره لنډیز جوړوي. دا ډاکټر نه دی، نه تشخیص کوي او نه درمل وړاندیز کوي.

**consentCheckbox**
- **English**: I understand, and I agree to share this report with my doctor.
- **اردو (Urdu)**: میں سمجھ گیا/گئی ہوں، اور اپنی رپورٹ ڈاکٹر کے ساتھ شیئر کرنے پر راضی ہوں۔
- **Roman Urdu**: Main samajh gaya/gayi hoon, aur apni report doctor ke sath share karne par razi hoon.
- **پښتو (Pashto)**: زه پوه شوم، او د خپل راپور د ډاکټر سره شریکولو ته رضایت لرم.

**start**
- **English**: Start the interview
- **اردو (Urdu)**: انٹرویو شروع کریں
- **Roman Urdu**: Interview shuru karein
- **پښتو (Pashto)**: مرکه پیل کړئ

**startSpeaking** — ⚠️ NOT reviewed
- **English**: Speak with voice
- **اردو (Urdu)**: آواز سے بات کریں
- **Roman Urdu**: Awaz se baat karein
- **پښتو (Pashto)**: په وینا ووایاست

**tapToAnswer** — ⚠️ NOT reviewed
- **English**: Tap to answer
- **اردو (Urdu)**: جواب دینے کے لیے ٹیپ کریں
- **Roman Urdu**: Jawab dene ke liye tap karein
- **پښتو (Pashto)**: د ځواب لپاره ټک وکړئ

**skip**
- **English**: Skip this question
- **اردو (Urdu)**: یہ سوال چھوڑ دیں
- **Roman Urdu**: Ye sawal skip karein
- **پښتو (Pashto)**: دا پوښتنه پرېږدئ

**stop** — ⚠️ NOT reviewed
- **English**: Stop the interview
- **اردو (Urdu)**: انٹرویو روکیں
- **Roman Urdu**: Interview rok dein
- **پښتو (Pashto)**: مرکه ودروئ

**stopBody** — ⚠️ NOT reviewed
- **English**: Stop the interview? Your answers so far will be sent to your doctor as an unfinished report, and the link will close.
- **اردو (Urdu)**: انٹرویو روکیں؟ اب تک کے جوابات نامکمل رپورٹ کے طور پر ڈاکٹر کو بھیج دیے جائیں گے، اور لنک بند ہو جائے گا۔
- **Roman Urdu**: Interview rokein? Ab tak ke jawabat unfinished report ke tor par doctor ko bhej diye jayenge, aur link band ho jayega.
- **پښتو (Pashto)**: مرکه ودروئ؟ تر اوسه پرې ځوابونه نابشپړه راپور په توګه ډاکټر ته لیږل کیږي او لینک تړل کیږي.

**completedTitle**
- **English**: Thank you — your report is ready
- **اردو (Urdu)**: شکریہ — آپ کی رپورٹ تیار ہے
- **Roman Urdu**: Shukriya — aap ki report tayyar hai
- **پښتو (Pashto)**: مننه — ستاسو راپور چمتو دی

**completedBody**
- **English**: Your answers have been sent to {doctor} at {clinic}. Please keep your appointment. If your symptoms get worse, seek care sooner.
- **اردو (Urdu)**: آپ کے جوابات {clinic} میں {doctor} کو بھیج دیے گئے ہیں۔ اپنی ملاقات پر ضرور آئیں۔ اگر تکلیف بڑھ جائے تو جلدی علاج لیں۔
- **Roman Urdu**: Aap ke jawabat {clinic} mein {doctor} ko bhej diye gaye hain. Apni appointment par zaroor aayen. Agar takleef barh jaye to jald ilaj lein.
- **پښتو (Pashto)**: ستاسو ځوابونه {clinic} کې {doctor} ته لیږل شوي. خپلې کتنې ته راشئ. که ستاسو حالت خراب شي، ژر پاملرنه ترلاسه کړئ.

**deliveredTitle** — ⚠️ NOT reviewed
- **English**: Your interview is finished
- **اردو (Urdu)**: آپ کا انٹرویو مکمل ہو گیا ہے
- **Roman Urdu**: Aap ka interview mukammal ho gaya hai
- **پښتو (Pashto)**: ستاسو مرکه بشپړه شوه

**deliveredBody** — ⚠️ NOT reviewed
- **English**: Your report has been sent to {doctor} at {clinic}. There is nothing more to do here — please keep your appointment.
- **اردو (Urdu)**: آپ کی رپورٹ {clinic} میں {doctor} کو بھیج دی گئی ہے۔ یہاں اور کچھ نہیں کرنا — اپنی ملاقات پر ضرور آئیں۔
- **Roman Urdu**: Aap ki report {clinic} mein {doctor} ko bhej di gayi hai. Yahan aur kuch nahi karna — apni appointment par zaroor aayen.
- **پښتو (Pashto)**: ستاسو راپور {clinic} کې {doctor} ته لیږل شوه. دلته نور څه اړین نه دی — خپله کتنه ته ضرور راشئ.

**escalatedBody** — ⚠️ NOT reviewed
- **English**: Your answers were sent to {doctor} at {clinic}, and you were asked to seek urgent care. If your symptoms get worse, seek care sooner.
- **اردو (Urdu)**: آپ کے جوابات {clinic} میں {doctor} کو بھیج دیے گئے ہیں، اور آپ کو فوراً دیکھ بھال لینے کو کہا گیا ہے۔ اگر تکلیف بڑھ جائے تو جلدی علاج لیں۔
- **Roman Urdu**: Aap ke jawabat {clinic} mein {doctor} ko bhej diye gaye hain, aur aap ko foran care lene ko kaha gaya hai. Agar takleef barh jaye to jald ilaj lein.
- **پښتو (Pashto)**: ستاسو ځوابونه {clinic} کې {doctor} ته لیږل شوي او تاسو ته سمدلاسه پاملرنه ترلاسه کړئ ویل شو. که ستاسو حالت خراب شي، ژر پاملرنه ترلاسه کړئ.

**emergencyCall**
- **English**: If this is an emergency, call now:
- **اردو (Urdu)**: اگر ایمرجنسی ہے تو ابھی کال کریں:
- **Roman Urdu**: Agar emergency hai to abhi call karein:
- **پښتو (Pashto)**: که بیړنی حالت دی، اوس زنګ ووهئ:

**footer**
- **English**: Guiding Patients. Supporting Doctors.
- **اردو (Urdu)**: Guiding Patients. Supporting Doctors.
- **Roman Urdu**: Guiding Patients. Supporting Doctors.
- **پښتو (Pashto)**: Guiding Patients. Supporting Doctors.

First-run intro — ⚠️ NOT reviewed (added 2026-10-25)

**English**
  1. **Answer in your own words** — Healthflow asks one question at a time. Speak your answer or type it — there are no wrong answers, and you can skip anything.
  2. **Only your doctor sees this** — Your answers become a report for the doctor you are seeing at this clinic. Your name and phone number are not sent to the AI services.
  3. **You are in control** — You can stop at any time. If your answers suggest an emergency, the interview stops and you are asked to seek care immediately.

**اردو (Urdu)**
  1. **اپنے الفاظ میں جواب دیں** — Healthflow ایک وقت میں ایک سوال پوچھتا ہے۔ جواب بول کر دیں یا لکھ کر — کوئی جواب غلط نہیں، اور آپ کچھ بھی چھوڑ سکتے ہیں۔
  2. **صرف آپ کا ڈاکٹر دیکھ سکتا ہے** — آپ کے جوابات اسی کلینک کے ڈاکٹر کے لیے رپورٹ بناتے ہیں جہاں آپ جا رہے ہیں۔ آپ کا نام اور فون نمبر AI خدمات کو نہیں بھیجا جاتا۔
  3. **فیصلہ آپ کا ہے** — آپ کسی بھی وقت روک سکتے ہیں۔ اگر جوابات سے ایمرجنسی کا اندیشہ ہو تو انٹرویو رک جاتا ہے اور آپ کو فوراً دیکھ بھال لینے کو کہا جاتا ہے۔

**Roman Urdu**
  1. **Apne alfaz mein jawab dein** — Healthflow ek waqt mein ek sawal poochta hai. Jawab bol kar dein ya likh kar — koi jawab ghalat nahi, aur aap kuch bhi skip kar sakte hain.
  2. **Sirf aap ka doctor dekh sakta hai** — Aap ke jawabat us clinic ke doctor ke liye report banate hain jahan aap ja rahe hain. Aap ka naam aur phone number AI services ko nahi bheja jata.
  3. **Faisla aap ka hai** — Aap kabhi bhi rok sakte hain. Agar jawabat se emergency ka andesha ho to interview ruk jata hai aur aap ko foran care lene ko kaha jata hai.

**پښتو (Pashto)**
  1. **په خپلو الفاظو ورکړئ** — Healthflow په یو وخت یوې پوښتنه پوښتاي. ځواب په وینا ورکړئ یا لیکلو — هیچ ځواب ناسمه نه دی، او تاسو هر څه کولای شئ پرېږدئ.
  2. **یوازې ستاسو ډاکټر ولیدای شي** — ستاسو ځوابونه همدې کلینیک ډاکټر لپاره راپور جوړوي چې تاسو ته ځئ. ستاسو نوم او د تلیفون شمېره AI خدماتو ته نه لیږل کیږي.
  3. **بیاړ ستاسو دی** — تاسو هر وخت کولای شئ ودروئ. که ستاسو ځوابونوڅخه بیړنۍ حالت وښیي، مرکه درېږي او تاسو ته سمدلاسه پاملرنه ترلاسه کړئ ویل کیږي.

- **English**: next = Next / skip = Skip / done = Got it / reopen = How this works
- **اردو (Urdu)**: next = اگلا / skip = چھوڑ دیں / done = سمجھ گیا / reopen = یہ کیسے کام کرتا ہے
- **Roman Urdu**: next = Agla / skip = Skip karein / done = Samajh gaya / reopen = Ye kaise chalta hai
- **پښتو (Pashto)**: next = بل / skip = پرېږدئ / done = پوه شوم / reopen = دا څنګه کار کوي

## Sign-off

This page was generated from the bank at version **2026.10-pilot.1**. Content is pinned by tests (`src/packages/clinical-protocol/tests`), so whatever a clinician approves here must still be present at merge time — raise BANK_VERSION and re-sign if content changes.

| Locale | Questions + rules | Patient copy | Reviewer name | Date | Notes |
| --- | --- | --- | --- | --- | --- |
| English | ☐ | ☐ | |
| اردو (Urdu) | ☐ | ☐ | |
| Roman Urdu | ☐ | ☐ | |
| پښتو (Pashto) | ☐ | ☐ | |

