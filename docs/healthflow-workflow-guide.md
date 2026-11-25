# Healthflow — System Workflow & Access Guide

Patient-facing medical intake. Healthflow collects a patient's **reported history** before an appointment and hands a structured report to the doctor.

It is not a diagnostic system. It never diagnoses, never names a condition or medicine, and never states a treatment.

The full step-by-step flow, including how the doctor opens the meeting to the patient, is in [system-flow.md](./system-flow.md).

# 1. Access and demo logins

| Item | Detail |
| --- | --- |
| Website | [http://100.94.197.13:3055](http://100.94.197.13:3055) (Tailscale) |
| Sign-in page | [clinic/login](http://100.94.197.13:3055/clinic/login) |
| Doctor login | `dr.bashir@bashir.clinic` / `Healthflow-Pilot-2026` |
| Admin login | `admin@bashir.clinic` / `Healthflow-Pilot-2026` |
| Seeded report | [demo report](http://100.94.197.13:3055/clinic/reports/e1903f34-e652-433f-b300-d554dc731354) |
| Deployment | Arch Linux server, app + PostgreSQL 18 on one box |
| Patient login | `patient@bashir.clinic` / `Healthflow-Pilot-2026` (seeded demo patient) |
| Version | `v0.1.0`, 267 unit tests and 44 browser tests passing (2026-11-25) |

**Fresh patient invite:** sign in as the doctor, open **New appointment**, then open the generated `/i/...` link. The link is single-use and expiring, and it is the patient's credential. Patients can also create an account (email verification, see [ADR-0008](./adr/0008-patient-accounts.md)) to browse doctors and schedule an appointment; an invitation link still works without one.

**Reset demo data (on the server):**

```sh
cd /srv/healthflow
npm run db:reset && npm run db:migrate && npm run db:seed
```

# 2. The workflow at a glance

From sign-in to a reviewed report, including the emergency branch.

```mermaid title="Happy path: sign-in to reviewed report"
flowchart TD
  A["Doctor signs in<br/>clinic/login"] --> B["Creates an appointment"]
  B --> C["Invitation minted:<br/>single-use /i/token link"]
  C --> D["Patient opens link<br/>on any device"]
  D --> E{"Consent gate<br/>en / ur / roman_ur / ps"}
  E -->|refused| F["No interview.<br/>Nothing recorded."]
  E -->|consented| G["Consent record written<br/>text version + timestamp"]
  G --> H["Interview starts"]
  H --> I["Bank-governed questions<br/>in the patient's language"]
  I --> J["Patient answers in<br/>their own words"]
  J --> K["LLM extracts answer<br/>into report slots"]
  K --> L{"Red flag fired?"}
  L -->|yes| M["Interview stops.<br/>Routed to emergency care."]
  L -->|no| I
  K --> N{"More questions?"}
  N -->|yes| I
  N -->|no| O["Report assembled<br/>with provenance"]
  O --> P["Report lands in the<br/>doctor's dashboard"]
  P --> Q["Doctor reviews,<br/>corrects with reason,<br/>marks as reviewed"]
  Q --> R["Append-only audit trail<br/>+ retention clock starts"]
```

# 3. Consent and access flow

The invariant: **no utterance exists without a consent record** (ADR-0003). The invitation token is single-use and expiring. The session token is server-side, hashed, and rotated at half its 12-hour lifetime.

```mermaid title="Consent record written before the first utterance"
sequenceDiagram
  participant Doc as Doctor
  participant App as App server
  participant DB as PostgreSQL
  participant Pat as Patient

  Doc->>App: Sign in (password)
  App->>DB: Store hashed session token
  App-->>Doc: Set session cookie (HttpOnly, SameSite=Lax)
  Doc->>App: Create appointment
  App->>DB: Appointment + invitation (token, expiry, consent version)
  App-->>Doc: Invite link /i/token
  Doc->>Pat: Share link
  Pat->>App: Open link
  App-->>Pat: Consent gate in patient language
  Pat->>App: Tick consent
  App->>DB: Consent record BEFORE any utterance
  loop Interview turns
    Pat->>App: Answer (utterance)
    App->>App: LLM extracts to slots
    App->>DB: Utterance + report items linked to it
  end
  App-->>Pat: Completed screen, link closes
  App-->>Doc: Report ready in dashboard
  Doc->>App: Review / correct / mark reviewed
  App->>DB: Audit events (append-only)
```

# 4. Interview engine: utterance to report

Questions come **only** from the clinician-reviewed question bank. Every report item keeps the link to the utterance that supports it. Support that cannot be confirmed is shown as **unverified** and never presented as fact.

```mermaid title="Provenance chain and the red-flag branch"
flowchart LR
  Q["Question bank<br/>clinician-reviewed,<br/>4 locales"] --> U["Utterance<br/>verbatim transcript<br/>+ position"]
  U --> LLM["LLM extractor<br/>groq / anthropic / fake<br/>ordered failover"]
  LLM --> S["Slots<br/>onset, severity,<br/>medicines, ..."]
  S --> V{"Utterance<br/>supports it?"}
  V -->|yes| VI["Verified item"]
  V -->|unclear| UV["Unverified item<br/>shown separately"]
  VI --> R["Report<br/>for the doctor"]
  UV --> R
  U --> RF{"Red-flag rules<br/>clinician-approved"}
  RF -->|fire| EM["Emergency escalation<br/>routing, not diagnosis"]
  RF -->|clear| LLM
```

**Provider note.** Production runs `LLM_PROVIDER=groq` (free tier, `openai/gpt-oss-120b`) with ordered failover and a deterministic fake extractor as the last resort, so a vendor outage degrades one turn instead of killing the interview. Speech runs `SPEECH_PROVIDER=fake` until an ElevenLabs key is added.

# 5. Deployment topology

```mermaid title="One Mac, one Arch server, one private network"
flowchart TD
  subgraph Mac["Dev Mac"]
    CODE["Working tree"]
    DEP["scripts/deploy.sh<br/>rsync, build, migrate, restart"]
    PULL["launchd 06:00<br/>pull-backups.sh"]
    BR["~/HealthflowBackups<br/>14-day rotation"]
    PULL --> BR
  end

  subgraph Tail["Tailscale private network"]
    TS["100.94.197.13"]
  end

  subgraph Box["Arch server"]
    SVC["healthflow.service<br/>Next.js on 3055"]
    PG[("PostgreSQL 18<br/>loopback, scram auth")]
    RT["retention timer<br/>daily 03:45"]
    BK["backup timer<br/>daily 03:15 pg_dump"]
    RT -->|Bearer CRON_SECRET| SVC
    BK --> PG
  end

  CODE --> DEP --> TS --> SVC
  SVC --> PG
  TS -->|browser| USER["Doctors and patients"]
  TS -->|rsync pull| PULL
  BK --> TS
```

# 6. Data lifecycle

| Data | Retention | Enforced by |
| --- | --- | --- |
| Interview audio | 7 days | retention timer, `/api/cron/retention` |
| Transcripts | 30 days | same sweep |
| Report items | 90 days | same sweep |
| Audit events | kept | append-only, never swept |
| Server dumps | 14 days | backup timer, `pg_dump` |
| Mac copies | 14 days | launchd pull |

The sweep needs the bearer `CRON_SECRET`: 503 if the secret is missing from the environment, 401 on a wrong or missing bearer, 200 with deletion counters on success. Every run writes a `retention.run` audit event.

# 7. Safety rules the code enforces

1. **Never diagnoses.** No condition names, no medicine names, no treatment statements, anywhere in code, UI copy, or reports.
2. **Bank-only questions.** The interview never asks a question that is not in the clinician-reviewed bank.
3. **Consent before content.** No utterance is stored without a consent record tied to the consent-text version and timestamp.
4. **Provenance or it did not happen.** Every report item links to its supporting utterance; unconfirmed items are flagged unverified and shown apart.
5. **Red flags are routing, not diagnosis.** A fired flag stops the interview and directs to emergency care.
6. **Corrections never overwrite the patient's words.** A doctor's correction creates a new revision with a stated reason.
7. **Audit is append-only.** Access to reports and consent records is recorded, never edited.

# 8. What is not finished yet

- **Clinician sign-off:** 10 red-flag rules and 8 unreviewed strings in `bank-meta.ts`; Pashto locale review.
- **Real voice path:** needs an `ELEVENLABS_API_KEY` and voice ID, then a real-phone check. Speech is `fake` today.
- **TLS:** reverse proxy, then `APP_ORIGIN=https://...` and `COOKIE_SECURE=1`. The `__Host-` cookie prefix flips back on with no code change.
