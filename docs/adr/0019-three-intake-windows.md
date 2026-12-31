# 0019. The intake in three windows

Date: 2026-12-30. Changes the page layout of 0014 (summary on top while answering) and the sending step of 0014.

## Decision

- **One window at a time:** the patient's own words, then the questions, then the summary. A bar on top shows which of the three is open. The window follows from the draft itself, so a reload or another device opens the same one.
- **One button sends.** The third window has "Approve and send to Dr. X". It saves the summary and hands it to the visit. The separate check page in between is gone. Without a visit the button is "Approve and save".
- **The summary is not shown beside a question.** It appears when the questions are done, or at once when an emergency warning ends them.
- **The page finds the visit.** Opened from the home page or the health record, the intake is for the soonest confirmed visit that still takes answers. The page names that doctor and offers "This is about something else". A visit that the page chose gets a draft, or answers saved earlier, only when they were answered for its field. "This is about something else" is also on the page of a saved summary, so that a line can be corrected without sending it.
- **A visit that the patient came from is theirs to decide.** When the draft was answered for another field, the page says so, names both fields and points to "Edit my words", which asks the questions of the new doctor. It does not block sending.
- **`/report/[id]` is only for a summary that was saved.** Before that it leads to the intake.
- **A saved summary asks for the password each time it opens** (31 December 2026). The page itself holds nothing of the summary. `POST /api/reports/[id]/open` checks the password, records the reading and gives back the summary with a sealed pass for that patient and that summary, good for 12 hours. The pass stays in the memory of the open page: it saves a change and reads the summary again. Leaving or reloading the page loses it. A finished draft comes with the same pass, because the patient has the summary on the screen: it saves the draft, and the page right after opens with it. So a save whose answer got lost can be repeated.
- **A refusal keeps the answers.** When the visit does not take them (cancelled, too late, has a summary already), they are saved, and the page says why and what can be done. An open draft says it before the patient approves, too.
- **A new warning is shown before anything else.** When the last check finds one, it is on the screen as soon as the summary is saved, before the visit is asked to take it. The patient stays there and goes on to the summary with a button, because the next page can be slow or ask for the password.

In code and documents this is "submit" or "send". "Approved" stays the word for an admin's decision about a doctor.

## Consequences

- **Before sending, the main complaint is changed only with "Edit my words"**, and the questions start again, because they follow from it. An answer is changed by being asked again. After sending, every line can be rewritten as text until the doctor reviews it.
- **While answering, the patient does not see earlier answers.** They are one step away, in the third window.
- **Two visits:** the soonest one is chosen. For the later one the patient opens the intake from that appointment.
- **A question list of the visit's doctor is not checked against a draft that was begun elsewhere.** Only the field is compared, as in 0018.
- **The new texts are not reviewed** by a native speaker in any of the four languages (`bank-meta.ts`).
