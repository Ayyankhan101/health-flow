# How Healthflow works, end to end

Healthflow collects a patient's **reported history** before an appointment and gives the
doctor a report built from the patient's own words. It never diagnoses, never names a
condition or a medicine, and never states a treatment. The AI only helps record answers;
the questions come from a clinician-reviewed bank, and red flags are rules in code.

## Who is who

- **Clinic**: Bashir Clinic, Karachi. Everything a doctor sees is scoped to their clinic.
- **Doctor**: a login. An *admin* doctor sees every appointment in the clinic; a normal
  doctor sees only their own patients.
- **Patient**: either has an **account** (sign-up, no e-mail code on the demo server) or
  is reached through a **single-use link** with no account.

## The patient's path (account)

1. **Sign up or sign in** at `/patient/login`. Sign-up works at once on the demo server.
2. **Book**: pick a doctor from the directory and a future time.
3. **Start the draft**: pick the interview type (general, mental health, follow-up) and
   start. This creates the interview and opens it.
4. **Interview**: the patient gives **consent first** (no answer is stored without a
   consent record), then answers by typing, tapping a choice, or speaking (the clip is
   transcribed on the server). The AI extracts each answer. A red-flag phrase stops the
   interview and tells the patient to get urgent care.
5. **Pay** (demo checkout, no real money). Payment is what unlocks the meeting.
6. **Report**: the patient can read their own report, built only from what they said,
   each item tied to the sentence it came from.
7. **Meeting**: see below.

## The other way in: a link from the doctor

A doctor can also create an appointment for a patient (`New appointment`). That makes a
**single-use, expiring link** (72 hours). The doctor sees the link **once**, copies it, and
sends it to the patient themselves (message, WhatsApp, e-mail). The patient opens it with
no account, gives consent and answers. If the patient loses it, the doctor makes a new
link and the old one stops working. Healthflow does not send messages for the doctor: the
e-mail sender is a fake, so nothing is delivered automatically.

## The doctor's path

1. **Dashboard** (`/clinic`): every appointment, grouped Today / Upcoming / Earlier, with
   filters (needs review, escalated, in flight, reviewed) and a patient search.
2. **Report**: read each item next to the quote it came from, **correct** an item (the
   original is kept as a revision), then **mark it reviewed**.
3. **Appointment page**: the patient's payment status, the meeting link, and the
   go-ahead (next section).

## How the doctor shares the meeting with the patient

Healthflow does **not** host video. The doctor uses their own room (Google Meet, Zoom, ...).

1. On the **appointment page** the doctor pastes the room link and clicks **Save link**.
2. The patient sees nothing yet but a **disabled "Join meeting"** with the note *"Your
   doctor will open the meeting here when it is time."* The link itself is not sent to the
   patient's browser at this point.
3. When the doctor is ready, they click **Let the patient join**. On the patient's
   dashboard **Join meeting becomes active** within about 20 seconds and opens the room.
4. **Close the meeting** takes it away again. Saving a *different* link also closes the
   meeting (and is audited), so a patient is never sent to an old room without the doctor confirming.

The server enforces two gates, not the screen: the appointment must be **paid**, and the
doctor must have **opened** the meeting. If either is missing the link never leaves the
server. Opening and closing are written to the audit log.

The appointment also stays on the patient's dashboard for a few hours after its scheduled
time, and for as long as the meeting is open, so *Join* does not disappear at the moment
it is needed.

## Safety rules the system keeps

- No answer is stored without a consent record.
- Interview links are single-use, expire, and are stored only as hashes.
- Red flags are code, not AI; the AI cannot talk to the patient.
- Every report item is tied to the patient's own words; unanswered items say "Not
  provided", never a guess.
- An append-only, hash-chained audit log records sign-ins, consent, corrections,
  reviews and meeting open/close.

## What is not automatic yet

- **No push notifications.** A patient waiting on the dashboard sees Join turn on within
  about 20 seconds (the page re-checks while the tab is open), but is not messaged when
  the tab is closed. A real e-mail/SMS sender would fix this.
- **Payment is a demo.** Nothing real is charged.
- **The doctor sends interview links by hand** (see above).
- **Voice answers** need the HTTPS address and a microphone; the first clip after a
  server restart is slow.
