# 0029. The health record is sorted into groups

Date: 2027-01-02. Amends 0012 in how the lifelong log is laid out, not in what it holds. Keeps 0014 (what the report says, and its order) and 0020 (who sees what, and for how long).

## Context

The log was one list of equal cards. An appointment, an intake and a finished visit looked alike. The same answers could stand up to three times: as a draft, as an intake and inside the appointment that held them. There was no overview. To find what was booked, what was still to be sent and what a doctor had written, a patient or a doctor had to read the whole list.

## Decision

- **Groups, in a fixed order.** On the health records page: the person box, the booked appointments (soonest first), the answers not sent yet, the past visits (newest first), and one closed list for cancelled and missed visits and other answers. On the profile the past visits come first, oldest first, from the day of the account. A group with nothing in it is left out.
- **A past visit is a closed row.** It shows the day and time, why the patient came, the doctor and field, and how many medicines, or that the prescription was withdrawn. The newest row is open from the start. Pressing a row shows who wrote it, what the doctor found, what to do next, the prescription, the doctor's notes and, in a second closed part, the patient's report. A title taken from the report keeps the marks it has there: "Translated by computer", and "Not sure, please check" when it could not be traced to the patient's words (0002).
- **The person box** comes first: name, date of birth and the conditions the patient wrote in their own words. A doctor sees the conditions only as long as 0020 allows.
- **Answers are folded into the appointment that holds them.** An intake has no card of its own while a booked appointment on the page holds it, or a completed one shows its report. Only what no appointment shows stays in the lists, so no entry disappears. An intake held by two appointments is shown in both.
- **The profile lists the booked appointments too.** It left them out before, as not yet history. The answers already sent to one would then stand in the closed list, as if nobody had them. So an appointment for a later day that was cancelled is there too, in the closed list. The days named at the top of the profile are the days the account has existed, not the days of the appointments.
- **The doctor gets the same layout.** The same person box and the same closed rows, in English, newest first. It arranges the same data. There is no new query and no migration.

## Left out on purpose

- **No allergy box.** Allergies have not been asked since 2026-12-29 (0016). The box would be empty or incomplete, and an empty box can be read as "none".
- **No names of prescribed medicines and no piece of the doctor's assessment in a closed row.** An old medicine without its dose reads as "takes now". A cut sentence can change its meaning. A closed row says only how many medicines there are.

## What does not change

The password the patient types to open the record. Consent. The sharing rule of 0020. The audit of every read of a clinical record. What the report says and the order of its parts (0014). The AI does not write into the record: it only arranges what a person said or wrote.

## Consequences

- A visit must be pressed to be read. Only the newest one is open.
- Printing opens everything, and so does printing the doctor's page.
- On the profile the entries are no longer in one strict order of time across the groups. The past visits run oldest first, and the booked appointments, unsent answers and the closed list follow them.
- A patient looks for sent answers inside their appointment, not in a list of answers.
- The new texts are UNREVIEWED in all four languages (`CONTENT_REVIEW` in `bank-meta.ts`).
