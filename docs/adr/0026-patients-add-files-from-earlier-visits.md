# 0026. Patients add files from earlier doctor visits

Date: 2027-01-02. Extends 0020 and 0013. Concerns 0021.

## Context

A patient often has papers from other doctors: a laboratory report, a prescription, a scan. There was no place for them after the summary, and the screens did not say how a record reaches the doctor. A tester asked whether a link has to be copied and pasted somewhere.

## Decision

- **A file belongs to the patient, not to one visit.** It is a PDF, JPG or PNG of 3 MB at most, ten for each patient. It can be added below the summary in the third intake window, in Health records, and on the call page, also during the call. Other pages link to Health records.
- **The booked doctor sees the files inside the appointment.** The rule is the one for visits with other doctors (`sharesHistory`, 0020): from the booking, after the fee is paid if there is one, until that appointment ends, while the patient's consent stands. The page of an earlier appointment stays closed when the same patient books again. There is no link to send. Each opening is an audit event.
- **The patient opens a file with the password**, like the rest of the record. Before that the page shows only how many files there are. Removing one deletes it for good and works without consent.
- **Content and name are sealed** and go with the account when it is removed (0013).
- **A photo is drawn anew in the browser before it is sent.** That makes it small, turns it the right way up, and leaves out what the phone wrote into it, such as the place. The server checks type and size again.
- **No company gets a file.** The app does not read it, and neither the question provider nor the speech provider receives it.
- **The screens say how records are kept and shared**, in five short points, beside the files and on the page after payment.

## Not chosen

- **Files in object storage.** One more service with patient data and one more key. In the database they are sealed, backed up and removed with everything else.
- **Attaching a file to one appointment.** The patient would have to add the same paper again for each doctor.
- **Reading the files with AI.** The AI collects what the patient says and does not interpret findings.
- **Telling the doctor about each new file.** The list in the appointment is always current.

## Consequences

- **The consent text does not name files yet. That is accepted for the demo only.** It speaks of the report and earlier visits. Before real patients it needs a reviewed sentence about files that the patient adds, and a new version (0021).
- All files together may take 200 MB in a database. The database shares one disk with about two weeks of its daily backups, each kept as a plain and an encrypted copy, so a full database takes about 6 GB there, and two full databases about 12 GB. Every release makes one more backup that is kept as long. When the limit is reached, a patient is told that no more can be added. **Before real patients, look at storage again:** seven accounts with ten large files each can fill the limit for everybody, and an administrator has no way to free the space.
- The doctor loses the files when the visit is completed. The page says so beside the notes.
- Nothing checks a PDF for harmful content. It is never opened on the server. The doctor's browser shows it in its own PDF viewer.
- A photo format that the browser cannot show, such as HEIC outside Safari, is refused with a message that says which files work.
- Ten files uploaded from a phone during a call use the same connection as the call. Two real phones have to show how much that disturbs the picture.
