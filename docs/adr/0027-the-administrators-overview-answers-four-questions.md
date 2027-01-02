# 0027. The administrator's overview answers four questions

Date: 2027-01-02. Extends 0010.

## Context

The administrator landed on eight equal tiles with totals. Nothing said what needed work, whether things went well, or what was coming.

## Decision

- **The page follows the questions an administrator comes with:** must I do something, what is happening today, what comes next, and is it going well. The heading answers the first one in words.
- **Only work an administrator can do counts as "needs you":** doctors who sent documents and wait for the check. Past visits that nobody closed stand beside it and name the doctors, because only the doctor can complete a visit or mark it as missed. A doctor who is suspended or switched off can no longer do so. Those visits are the administrator's to cancel, and then the heading says so.
- **It shows accounts and appointment times, never clinical content, and no patient names.** `adminOverview` reads appointments, accounts, doctor profiles, the upload times of their documents, and open times. Tests check both.
- **The time is whole days in Pakistan that end yesterday:** 7 days, 4 weeks or 12 weeks, against the same length before. Today is not over, so it would always look worse.
- **"Not closed"** is a confirmed visit whose end passed more than 30 minutes ago. The appointments list has the same filter.
- **A number with a link opens a list with exactly that many visits.** Weeks and percentages have no link, because no list shows them. A type of doctor opens its doctors instead.
- **A booked visit that was not paid in time** counts as booked, and its time counts as open, because both are true. The page says how many there are.
- **Every chart can be read without colour and without a mouse:** numbers in words, arrow keys, and a table with the same numbers.
- **No chart library.** The server draws everything as plain boxes. Only the visits chart has browser code, about 2 kB. The styles load with this page alone.

## Chart colours

Checked for the common kinds of colour blindness and for contrast against the panel, all pairs, in light and dark. Change them together and check them again.

| | Light | Dark |
| --- | --- | --- |
| Completed | `#00897b` | `#14a292` |
| Not closed | `#d68000` | `#c5911a` |
| Cancelled | `#6454bc` | `#8f7ff0` |
| Missed | `#b43837` | `#dd4f5a` |
| Busiest times, from few to many | `#79c2b6` `#36a293` `#007a6d` `#00524a` | `#1f665e` `#217f73` `#35b3a2` `#8fe3d5` |

## Not chosen

- **Fees.** The payment page is a demo, so the sums mean nothing yet.
- **The change in percent.** With small numbers it misleads: from 1 to 3 is "200% more". The page says "Up from 1".
- **A page that refreshes itself.** Nobody watches it all day, and each refresh costs the server work.

## Consequences

- "Completed" falls when doctors do not close their visits, even if the visits took place. The orange part of the chart shows how many.
- For up to an hour after midnight, a visit that ran over midnight can be "not closed" in yesterday's bar and not yet in the list. The bar counts whole days, and the list gives the doctor half an hour.
- Each opening runs eight small counts at the same time. With many more visits, look at them again.
