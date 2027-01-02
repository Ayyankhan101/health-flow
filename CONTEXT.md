<p align="center"><img src="./public/img/logo-round.webp" alt="Shifa Flow" width="200"></p>

# Shifa Flow

Shifa Flow is where a patient describes what is wrong, gets it organised into a report, books a verified doctor, has a video consultation and keeps the outcome. The AI part collects reported history only: it is not a diagnostic system.

## The name

**Shifa Flow**:
The product, always as two words. Technical names such as `healthflow-deploy` and the database `healthflow` keep the old word, see [ADR-0023](./docs/adr/0023-the-product-is-called-shifa-flow.md).
_Avoid_: HealthFlow, ShifaFlow (only the picture of the logo writes it without the space, see [docs/logo](./docs/logo/README.md))

## Language

**Patient**:
A person who signs in to describe their symptoms, book appointments and read their own records.
_Avoid_: User, client, case

**Doctor**:
A clinician with an account. Only an approved doctor can be booked, consult or prescribe. The only person who makes clinical decisions.
_Avoid_: Provider, user

**Admin**:
A person who approves doctors and manages accounts and appointments. An admin does not see clinical content, and sees a patient's contact only in masked form.
_Avoid_: Superuser, clinic manager

**Verification**:
An admin's decision about a doctor account: pending, approved, rejected or suspended.
_Avoid_: Onboarding, activation

**Intake**:
The exchange in which a patient describes their problem in their own words and answers the follow-up questions for what is still missing. It collects; it does not assess, diagnose or advise. The interface shows it as three windows, one at a time: own words, questions, then the summary to check and send.
_Avoid_: Chat, triage, screening, interview

**Symptom submission**:
One patient's run through one intake, from their first description to the report they submit.
_Avoid_: Session, conversation, encounter, interview session

**Question bank**:
The clinician-reviewed questions an intake may ask, in every supported language: five for the doctor's field. The common questions (how long, how bad, medicines, allergies, already seen a doctor) are asked only when a field has no five of its own; otherwise they are filled when the patient mentions them. Besides the bank, an intake asks only an own question of the booked doctor.
_Avoid_: Prompt, script, flow

**Own question**:
A question in a doctor's own words, in every supported language, for the patients who book that doctor. The doctor vouches for it; it is not in the question bank. In the report its text is the label of the answer.
_Avoid_: Custom question, personal question

**Doctor's list**:
The one to five questions a doctor asks in place of the five for their field: ready ones from the question bank, own questions, or both. An intake keeps the list it began with.
_Avoid_: Question set, template

**Read aloud**:
A computer voice speaks the question the patient has to answer now. It speaks only the intake's questions, never the patient's words or a report.
_Avoid_: Narration, voice assistant

**Not asked**:
A report line that is empty because the intake never asked for it. Shown to the doctor apart from "not mentioned", because it says nothing about the patient.
_Avoid_: None, missing

**English**:
The patient's words put into English by a computer, for the doctor. It stands beside the original and never replaces it, and the patient does not see it.
_Avoid_: Translated report, summary

**Field**:
The type of doctor, such as gynecologist or dentist. It decides which five questions the patient is asked, unless the booked doctor has a list of their own. The booked doctor sets the field; without a booking the patient picks it.
_Avoid_: Department, category

**Slot**:
One piece of information an intake collects, such as duration, severity or current medicines. Not a bookable time.
_Avoid_: Variable, answer key

**Utterance**:
One patient turn: the verbatim text the patient submitted, plus its position in the intake.
_Avoid_: Message, response, input

**Reported history**:
What the patient said about their health, recorded without judgement of whether it is clinically accurate.
_Avoid_: Medical history, findings

**Report**:
The structured summary of reported history for one symptom submission.
_Avoid_: Diagnosis, chart

**Report item**:
One line of a report, linked to the utterance that supports it or marked as written by a named person.
_Avoid_: Entry, finding

**Report version**:
An immutable copy of a report: the AI draft, the patient's submitted text, or a doctor's review. A later version never overwrites an earlier one.
_Avoid_: Revision, override

**Unverified**:
A report item whose supporting utterance could not be confirmed. Displayed separately and never counted as reported history.

**Consent record**:
The patient's recorded permission for AI processing by the outside companies the text names, and for sharing their report with the doctor they book, tied to a consent text version, the language they read and a time. It can be withdrawn. A new text version needs a new one. No utterance exists without one.
_Avoid_: Agreement, opt-in

**Red flag**:
A clinician-approved safety rule that stops follow-up questions and tells the patient to seek urgent care.
_Avoid_: Alert, risk score

**Emergency escalation**:
Directing the patient to emergency services because a red flag fired. It is a routing decision, not a diagnosis.
_Avoid_: Triage, diagnosis

**Availability slot**:
A time a doctor has opened for booking.
_Avoid_: Slot (on its own), schedule entry

**Appointment**:
A booked consultation between one patient and one doctor: confirmed, completed, cancelled or missed. Booking leads straight to the intake; the report can be attached to the appointment until the call opens.
_Avoid_: Booking, visit

**Not closed**:
An appointment that is still confirmed 30 minutes after its end, because the doctor neither completed it nor marked it as missed.
_Avoid_: Open, overdue

**Lapsed appointment**:
A confirmed appointment whose fee was not paid within 15 minutes of booking. It stands and can still be paid, but its time is open to other patients. The first who books that time takes it, and the lapsed appointment is then cancelled.
_Avoid_: Expired

**Review**:
A doctor checking a report, editing it if needed, and marking it reviewed. Until then it shows as not yet reviewed by a doctor.

**Consultation**:
The video or audio call for a confirmed appointment, open only to that patient and that doctor.
_Avoid_: Meeting, session

**Consultation note**:
The doctor's own record of a consultation, including their assessment.
_Avoid_: Report

**Prescription**:
Medicines a doctor writes for one appointment. Never produced or suggested by the AI. A correction is a new version.
_Avoid_: Recommendation

**Health record**:
The patient's lifelong log, starting the day the account is created: every appointment whatever its status, every intake the patient has not removed, and for a completed appointment the reviewed report, consultation note and prescription, and every earlier file the patient has not removed. It stays for the life of the account. The patient types their password again each time they open it, and so for one saved summary on its own page, except right after they saved it. On the health records page it is sorted into groups: the booked appointments first, then answers not sent yet (with the buttons to continue or remove them), then the past visits newest first, and the cancelled or missed visits and other answers in one closed list. On their profile, to read or print, it holds everything from the day of the account until that moment: the past visits oldest first, then the same other groups, with the appointments booked for later days among them. A doctor sees only the completed part, as the same past visits: their own visits with that patient, and other doctors' visits from the booking until their own appointment ends, and the earlier files for that same time, while the patient's consent stands.
_Avoid_: Chart, EMR, medical log

**Earlier file**:
A paper from an earlier doctor visit, such as a report or a prescription, that the patient adds to their health record as a photo or PDF. A booked doctor sees it inside the appointment until that appointment ends, while the patient's consent stands. The app does not read it, and no outside company gets it. The interface says "files from earlier doctor visits".
_Avoid_: Document (that is a doctor's licence or certificate), attachment, upload

**Verified contact**:
A patient has confirmed, with a 6-digit code, the e-mail address or mobile number they registered with. Needed before booking or an intake once `VERIFICATION_DELIVERY` is set; off by default.

**Sealed**:
Encrypted before it is stored and opened only by the app. It covers everything that identifies a patient or describes their health.
_Avoid_: Hashed, protected

**Removed account**:
A patient deleted their own account, and everything stored about them went with it. It cannot be undone.
_Avoid_: Deactivated, closed

**Deactivated account**:
An admin stopped an account from signing in. Its records stay, and the admin can reactivate it.
_Avoid_: Removed, deleted

**Payment gate**:
Nothing of an appointment's content reaches the doctor until it is paid. It applies to appointments booked while `PAYMENT_PROVIDER` is set; off by default. A fee can be paid until the planned end of the appointment.

**AI draft**:
The symptom report before a doctor's review, shown as one summary: the main complaint, highlighted; the questions with their answers and what was not mentioned; then the patient's own words. The interface calls it the summary. The patient sees it once the questions are done, and no doctor sees it before the patient sends it.

**Removed draft**:
An intake the patient deleted before any appointment held it. The words, answers and summary are deleted for good, and it leaves the health record. The audit trail keeps only that a draft was removed.
_Avoid_: Discarded, archived

**Audit event**:
An append-only record of access to, or change of, clinical content, consent or an account's standing. All of them together are the audit log. The database refuses to change or delete one, and a nightly check looks for a break in the chain that links them.
