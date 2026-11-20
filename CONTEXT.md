# Healthflow

Healthflow collects a patient's reported medical history before an appointment and hands a structured report to the doctor. It is not a diagnostic system and not a clinical record.

## Language

**Clinic**:
The organization that employs doctors and owns appointments, invitations and reports.
_Avoid_: Practice, tenant, account

**Doctor**:
A clinician with dashboard access to the reports of their clinic's appointments. The only person who makes clinical decisions.
_Avoid_: Provider, user, clinician-account

**Patient**:
The person an appointment is for. Patients sign in with their own account (ADR-0008) for the dashboard; an interview is still reached through an invitation.
_Avoid_: User, client, case

**Appointment**:
A scheduled consultation between one patient and one doctor.
_Avoid_: Booking, visit, session

**Invitation**:
A single-use, expiring link that grants one patient access to one interview without signing in. It is not a login and does not create an account.
_Avoid_: Login, magic link, access code

**Interview**:
The structured question-and-answer exchange a patient completes before an appointment. It collects information; it does not assess, diagnose or advise.
_Avoid_: Chat, triage, screening, intake form

**Interview session**:
One patient's run through one interview, from consent to completed report.
_Avoid_: Conversation, encounter

**Question bank**:
The clinician-reviewed questions an interview may ask, in every supported language. The interview never asks a question that is not in the bank.
_Avoid_: Prompt, script, flow

**Slot**:
One piece of information an interview must collect, such as onset, severity or current medicines.
_Avoid_: Field, variable, answer key

**Utterance**:
One patient turn: the verbatim transcript the patient submitted, plus its position in the interview.
_Avoid_: Message, response, input

**Reported history**:
What the patient said about their health, recorded without judgement of whether it is clinically accurate.
_Avoid_: Medical history, findings, symptoms

**Report**:
The structured summary of reported history for one appointment, assembled from answers and delivered to the doctor before the consultation.
_Avoid_: Diagnosis, summary, note, chart

**Report item**:
One line of a report, always linked to the utterance that supports it. An item without a supporting utterance is unverified and never presented as fact.
_Avoid_: Entry, finding

**Unverified**:
A report item whose supporting utterance could not be confirmed. Displayed separately and never counted as reported history.

**Consent record**:
The patient's recorded permission to collect the interview and share the report with a named doctor, tied to the consent text version and a timestamp.
_Avoid_: Agreement, opt-in

**Red flag**:
A clinician-approved safety rule that routes an interview to urgent or emergency care and stops further questioning.
_Avoid_: Alert, warning, risk score

**Emergency escalation**:
Ending the interview and directing the patient to emergency services because a red flag fired. It is a routing decision, not a diagnosis.
_Avoid_: Triage, diagnosis

**Review**:
A doctor marking a report as read before the consultation.

**Correction**:
A doctor's amendment of a report item, with a stated reason, producing a new report revision. The patient's original reported history is never overwritten.
_Avoid_: Edit, override

**Audit event**:
An append-only record of access to, or change of, a report or consent record.

**Clinical record**:
The doctor's own official medical documentation. Healthflow does not produce it and does not replace it.
_Avoid_: Chart, EMR, patient file
