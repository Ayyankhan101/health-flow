# Healthflow — System Workflow & Access Guide

> Patient-facing medical intake. Healthflow collects a patient's **reported history** before an appointment and hands a structured report to the doctor. It is not a diagnostic system: it never diagnoses, never names a condition or medicine, never states a treatment.

## 1. Access and demo logins

| What | Value |
| --- | --- |
| **Website** | `http://100.94.197.13:3055` (Tailscale) |
| **Sign-in page** | `http://100.94.197.13:3055/clinic/login` |
| **Doctor login** | `dr.bashir@bashir.clinic` / `Healthflow-Pilot-2026` |
| **Admin login** | `admin@bashir.clinic` / `Healthflow-Pilot-2026` |
| **Seeded report** | `http://100.94.197.13:3055/clinic/reports/e1903f34-e652-433f-b300-d554dc731354` |
| **Deployment** | Arch Linux server, app + PostgreSQL 18 on one box, reached over Tailscale |
| **Version** | `v0.1.0`, commit `7d2e899`, CI green (150 unit tests + 8 e2e suites) |

**Fresh patient invite:** sign in as the doctor → **New appointment** → open the generated `/i/...` link (single use, expiring; the link *is* the patient's credential — patients never have accounts).

**Reset demo data (server):** `cd /srv/healthflow && npm run db:reset && npm run db:migrate && npm run db:seed`

## 2. The workflow at a glance

```mermaid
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

## 3. Consent and access flow

The invariant: **no utterance exists without a consent record** (ADR-0003). The invitation token is single-use and expiring; the session token is server-side, hashed, and rotated at half its 12-hour lifetime.

```mermaid
sequenceDiagram
  participant Doc as Doctor
  participant App as App server
  participant DB as PostgreSQL
  participant Pat as Patient

  Doc->>App: Sign in (password)
  App->>DB: Store hashed session token
  App-->>Doc: Set session cookie (HttpOnly, SameSite=Lax)
  Doc->>App: Create appointment
  App->>DB: Appointment + invitation (token, expiry, consent text version)
  App-->>Doc: Invite link /i/token
  Doc->>Pat: Share link
  Pat->>App: Open link
  App-->>Pat: Consent gate in patient language
  Pat->>App: Tick consent
  App->>DB: Consent record (version, timestamp) BEFORE any utterance
  loop Interview turns
    Pat->>App: Answer (utterance)
    App->>LLM: Extract to slots (via provider interface)
    App->>DB: Utterance + report items linked to it
  end
  App-->>Pat: Completed screen, link closes
  App-->>Doc: Report ready in dashboard
  Doc->>App: Review / correct / mark reviewed
  App->>DB: Audit events (append-only)
```

## 4. Interview engine: from utterance to report

Questions come **only** from the clinician-reviewed question bank. Every report item keeps the link to the utterance that supports it; support that cannot be confirmed is shown as **unverified** and never presented as fact.

```mermaid
flowchart LR
  Q["Question bank<br/>clinician-reviewed,<br/>4 locales"] --> U["Utterance<br/>verbatim transcript<br/>+ position"]
  U --> LLM["LLM extractor<br/>provider interface:<br/>groq / anthropic / fake<br/>ordered failover"]
  LLM --> S["Slots<br/>onset, severity,<br/>current medicines, ..."]
  S --> V{"Utterance<br/>supports it?"}
  V -->|yes| VI["Verified report item"]
  V -->|unclear| UV["Unverified item<br/>shown separately,<br/>never counted as history"]
  VI --> R["Report<br/>for the doctor"]
  UV --> R
  U --> RF{"Red-flag rules<br/>clinician-approved"}
  RF -->|fire| EM["Emergency escalation<br/>routing, not diagnosis"]
  RF -->|clear| LLM
```

**Provider note:** production runs `LLM_PROVIDER=groq` (free tier, `openai/gpt-oss-120b`) with ordered failover and a deterministic fake extractor as the last resort, so a vendor outage degrades one turn instead of killing the interview. Speech runs `SPEECH_PROVIDER=fake` until an ElevenLabs key is added.

## 5. Deployment topology

```mermaid
flowchart TD
  subgraph Mac["Dev Mac"]
    CODE["Working tree"]
    DEP["scripts/deploy.sh<br/>rsync + build + migrate + restart"]
    PULL["launchd 06:00<br/>scripts/pull-backups.sh"]
    BR["~/HealthflowBackups<br/>14-day rotation"]
    PULL --> BR
  end

  subgraph Tail["Tailscale (private network)"]
    TS["ayyan.taild74aa8.ts.net<br/>100.94.197.13"]
  end

  subgraph Box["Arch server"]
    SVC["healthflow.service<br/>Next.js on :3055<br/>Restart=on-failure"]
    PG[("PostgreSQL 18<br/>loopback only<br/>peer + scram auth")]
    RT["healthflow-retention.timer<br/>daily 03:45"]
    BK["healthflow-backup.timer<br/>daily 03:15 pg_dump"]
    RT -->|Bearer CRON_SECRET| SVC
    BK --> PG
  end

  CODE --> DEP --> TS --> SVC
  SVC --> PG
  TS -->|browser: http://100.94.197.13:3055| USER["Doctors & patients"]
  TS -->|rsync pull| PULL
  BK -->|"dumps in /var/backups/healthflow"| TS
```

## 6. Data lifecycle

| Data | Retention | Enforced by |
| --- | --- | --- |
| Interview audio | 7 days | `healthflow-retention.timer` → `/api/cron/retention` (Bearer `CRON_SECRET`) |
| Transcripts | 30 days | same sweep |
| Report items | 90 days | same sweep |
| Audit events | kept | append-only, never swept |
| Database dumps | 14 days on server, 14 days on Mac | `healthflow-backup.timer` + launchd pull |

Retention returns 503 if `CRON_SECRET` is missing from the environment, 401 on a wrong or missing bearer, 200 with deletion counters on success. Every deletion writes a `retention.run` audit event.

## 7. Safety rules the code enforces

- **Never diagnoses.** No condition names, no medicine names, no treatment statements — in code, UI copy, or reports.
- **Bank-only questions.** The interview never asks a question that is not in the clinician-reviewed bank.
- **Consent before content.** No utterance is stored without a consent record tied to the consent-text version and timestamp.
- **Provenance or it did not happen.** Every report item links to its supporting utterance; unconfirmed items are flagged unverified and shown apart.
- **Red flags are routing, not diagnosis.** A fired flag stops the interview and directs to emergency care.
- **Corrections never overwrite the patient's words.** A doctor's correction creates a new revision with a stated reason.
- **Audit is append-only.** Access to reports and consent records is recorded, never edited.

## 8. What is not finished yet

- Clinician sign-off: 10 red-flag rules + 8 unreviewed strings in `bank-meta.ts`; Pashto locale review.
- Real voice path: needs an `ELEVENLABS_API_KEY` + voice ID, then a real-phone check (`SPEECH_PROVIDER=fake` today).
- TLS: reverse proxy + `APP_ORIGIN=https://...` + `COOKIE_SECURE=1` flips the `__Host-` cookie prefix back on with no code change.
