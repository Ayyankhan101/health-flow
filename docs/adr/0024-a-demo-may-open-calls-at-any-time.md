# 0024. A demo may open calls at any time

Date: 2027-01-01. Concerns 0010 and 0012.

## Context

The call, the doctor's notes and "Complete the consultation" open 10 minutes before the booked time. Demo times begin tomorrow at the earliest, so a tester never saw them and reported them as missing.

## Decision

- **`DEMO_CALL_ANYTIME=1` opens them as soon as the visit is booked**, and paid when a fee is due. It works only with `DATA_MODE=demo`. With real data it has no effect, and production refuses to start with it.
- **One function decides:** `callOpensAt` in `src/lib/server/appointments.ts`. The pages and the server both ask it.
- **Nothing else moves.** The call still closes 30 minutes after the visit ends. The doctor still reviews the report first. Sending a report and choosing among visits still follow the booked time.

## Not chosen

- Demo times a few minutes from now. They would run out while nobody is testing, and two testers would have to be quick.
- Opening calls earlier for everybody. A patient would wait alone in a call that no doctor expects.

## Consequences

- With the setting on, nobody sees "The call opens at …" on the demo. Take it away to test that text.
- A doctor can close a demo visit days before its time.
- A patient can send a report after the doctor has joined. The call then stops for the doctor until the report is reviewed, and the page says so.
