# 0025. Cloudflare relays video calls, and a dropped call comes back

Date: 2027-01-01. Extends 0010. Concerns 0015 and 0021.

## Context

A call runs directly between two browsers, on any phone or laptop, with nothing to install. Two things kept it from working outside one network. Many mobile and office networks refuse a direct path, and then a call needs a relay (a TURN server). And a call whose network dropped for a moment never came back: both people had to leave and join again.

## Decision

- **Cloudflare's TURN service is the relay.** It is free up to 1,000 GB a month. It also answers over TLS on port 443, which passes networks that block everything but web pages.
- **Our server makes a login for each person who joins**, in the answer to the "join" signal. It ends after two hours. The page never holds one before, and nobody else can ask for one: the same checks as for the call itself come first, and a person can join ten times a minute.
- **Without an answer from Cloudflare the call still starts**, and tries the direct path. The log says so, without names or addresses.
- **A TURN server of our own stays possible** with `TURN_URLS` and `TURN_SECRET`. It replaces the fixed user name and password of before, which every visitor of the page could have read and used without end.
- **The side that made the last offer makes the next one** when the line drops. Each offer opens a new attempt with its own mark, and signals of an older attempt or of a second open page are left alone (`src/components/call-exchange.ts`). After five attempts the page says that the call failed and shows "Try again", which joins anew. If the person who was away comes back later than that, the attempts start again without a button.
- **Closing or reloading the page counts as leaving**, so the other person reads that and not "Connecting again".

## Not chosen

- **coturn on our server.** Port 443 belongs to the website there, so the networks that need a relay most would still fail. It would also be one more open service beside the patient database.
- **A ready video service** (Daily, LiveKit Cloud, Jitsi as a service, Metered). Their free plans end at a number of minutes or people, and the picture would pass through their servers.
- **Joining again by itself after a drop.** Every join is an entry in the audit log and a new login.

## Consequences

- Cloudflare sees the internet address of both people and how much they send. It cannot see or hear the call, which is encrypted from browser to browser. Before real patients, decide whether the consent text has to name it (0021).
- Above 1,000 GB a month Cloudflare charges for each GB.
- Signals stay in the table `call_signal` and hold internet addresses. Nothing deletes them yet. Settle that before real patients too.
- A page opened before this release and one opened after it do not connect. Release outside visit times.
- Tests cover a dropped line, minutes without internet on either side and a call that cannot connect, all on one machine. Two phones on two mobile networks have to be tried by people.
