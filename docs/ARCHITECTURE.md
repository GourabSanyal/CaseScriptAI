# HereForYou — Architecture (HLD + LLD)

> **Single entry point** for any new IDE session, AI agent or contributor. Read this first, then follow the links in §1 for depth.
> Product: Companion Chat + Membership + Therapist Sessions, India, Android APK.
> Build order lives in [`docs/SLICES.md`](SLICES.md). This file says **what** and **why**; SLICES says **in what order** and **how far along**.

---

## 0. Change control (read before editing anything)

**Every change to the app's behaviour, data, routes, providers or modules must update this file in the same commit/PR.** Concretely:

| If you change… | Update in this file |
|---|---|
| A feature, flow or screen group | §3 feature map, §5 HLD flow diagrams, §8 mobile routes |
| A business rule (price, limits, timings, consent, crisis) | §2 decision ledger **and** the diagram that encodes it |
| A service/provider/vendor | §4 HLD system diagram, §6 module map |
| A table, column or access rule | §7 ERD + row-level access table |
| An API route | §9 API surface |
| A state or transition | §10 state machines |
| A cross-service sequence | §11 sequences |

Also: tick the slice in [`SLICES.md`](SLICES.md), add an ADR in [`docs/adr/`](adr/) for any hard-to-reverse decision, and add new domain words to [`CONTEXT.md`](../CONTEXT.md). A PR that changes behaviour but leaves these diagrams stale is **not done**.

Diagrams are Mermaid so they diff in git and render on GitHub/Cursor. Do not replace them with images.

---

## 1. Doc map (where to look for more context)

| Doc | Owns | Read when |
|---|---|---|
| [`CONTEXT.md`](../CONTEXT.md) | Domain language (Guest, Member, Drop, Leftover Time…) | Always — use these words in code, UI and docs |
| [`docs/adr/`](adr/) 0001–0004 | Hard-to-reverse decisions and why | Before questioning stack/product direction |
| [PRD #21](https://github.com/GourabSanyal/CaseScriptAI/issues/21) | 54 user stories, implementation + testing decisions, out of scope | When a story's exact wording matters |
| **`docs/ARCHITECTURE.md`** (this) | HLD, LLD, decisions → implementation | Designing or changing anything |
| [`docs/SLICES.md`](SLICES.md) | Slices, sub-slices, status, test plans | Starting/resuming work |
| [`PROJECT_RULES.md`](../PROJECT_RULES.md) | TDD gate, layers, code standards, UI rules | Writing code |
| [`AGENTS.md`](../AGENTS.md) | Stack, commands, key files | Running/building |
| [`docs/OWASP_MOBILE_TOP_10.md`](OWASP_MOBILE_TOP_10.md) | Mobile security checklist | Auth, storage, crypto, network, logging |
| [`docs/assets/README.md`](assets/README.md) | Design assets (Serene Clinical) | UI work |
| [`docs/agents/`](agents/) | Issue tracker, triage labels, domain-doc conventions | Filing/triaging issues |
| [`apps/cloud-api/README.md`](../apps/cloud-api/README.md) | Backend run/deploy specifics | Backend work |

Conflict rule: ADRs + CONTEXT + PRD #21 > this file > SLICES > skills. If this file disagrees with an ADR, fix this file.

---

## 2. Business decision ledger → implementation

Every rule below is enforced **on the server** (mobile only displays). "Where" points at the LLD section that implements it.

| # | Decision | Source | Implementation consequence | Where |
|---|---|---|---|---|
| B1 | Product = AI Companion Chat leading into paid Sessions with a licensed Therapist; AI is support, never therapy | ADR 0001 | Copy never says "AI therapist"; summaries report, never diagnose | §3, §6 `summary` |
| B2 | Crisis Response never behind login/payment/Trial/expiry | ADR 0001, PRD 9–10 | Crisis check runs **before** any entitlement check; helpline UI is static in the app bundle | §11.1 |
| B3 | Crisis detection doesn't trust the chat model: keyword list (EN/HI/Hinglish) + separate risk-classifier call | ADR 0003, PRD 14 | Two independent detectors, OR'ed; chat LLM never sees a crisis turn first | §6 `crisis`, §11.1 |
| B4 | Therapist crisis push carries no chat text; app never claims 24×7 watching | PRD 12–13 | Push payload = `{type:'crisis', patientRef}` only | §6 `notify` |
| B5 | Trial = 15 min Companion Chat, once per device, server-enforced | PRD 5, Impl | `trials` keyed by device hash; server meters seconds | §7, §10.3 |
| B6 | Guest chat kept 24 h, deleted unless claimed at signup | PRD 4, 7–8 | `chats.expires_at`; hourly purge job; claim on signup re-owns rows | §7, §11.2 |
| B7 | Age gate; under 18 needs a Guardian; under 13 no Companion Chat | PRD 2–3, 19–20 | `profiles.age_band`; chat endpoint rejects `under_13`; Guardian owns minor account | §7, §10.3 |
| B8 | Google sign-in first (phone OTP later) | ADR 0002 | Supabase Auth Google provider; Clerk + `/dev/login` removed | §4 |
| B9 | Three separate consents: terms, share Chat Summary, record Sessions; recording revocable | PRD 16–18 | `consents` table, one row per type with timestamp; Session Summary only if both parties consented | §7, §11.4 |
| B10 | Data in India (Supabase Mumbai); only the Patient's current Therapist reads chats/summaries/notes/Records | ADR 0002 | Postgres row-level security (RLS) policies; service key only in server jobs | §7.2 |
| B11 | Operator sees payments, bookings, statuses, failures — never chats/summaries/notes | PRD 51–53 | `operator` role with RLS denying clinical tables; operator views are SQL views | §7.2 |
| B12 | Membership = 1 month, ₹3,499, 4 Sessions + 40 h chat; manual renewal; reminder 3 days before expiry | PRD 22–26 | `memberships` row with counters; chat metering; scheduled reminder job | §10.2 |
| B13 | Refund Window: full refund within 3 days if no Session happened | PRD 24 | Refund allowed iff `now < paid_at+3d` and no Session reached `live` | §10.2 |
| B14 | Session Credits (Interrupted >30 min lost, Therapist cancellation) valid +30 days; never cash | CONTEXT, PRD 28 | `session_credits.expires_at`; booking consumes credit before membership Session | §7 |
| B15 | Pay via Razorpay (UPI/card) as an individual; first Members via manual UPI marked by operator | Impl | `PaymentProvider` adapter: `razorpay` + `manual_upi`; same Membership state | §6 `payments` |
| B16 | Expired Membership locks chat but not Crisis Response | PRD 27 | Entitlement check after crisis check | §11.1 |
| B17 | Availability = weekly hours in IST minus blocked dates; Slots +1 h…+14 d, soonest first, across Therapists | PRD 29–31 | Slot generator is a pure function; IST only, no tz picker | §6 `booking` |
| B18 | Reschedule until 24 h before | PRD 32 | Server rejects inside 24 h | §9 |
| B19 | Different Therapist sees the Record only with booking-time consent | PRD 33 | `record_shares(patient, therapist)` row written at booking | §7.2 |
| B20 | Slot reserves 60 min + Leftover Time owed + 15 min Buffer | Impl | Overlap check uses reserved span | §6 `booking` |
| B21 | Session = 1 h audio/video in-app (LiveKit); visible Recording label | PRD 36–37 | Existing `RealtimeProvider`; label driven by `recording_enabled` | §6 `session` |
| B22 | Only the Therapist can End; everything else is a Drop | PRD 39–40 | `/end` requires therapist role; LiveKit webhooks → Drop | §10.1 |
| B23 | Server clock pauses when <2 participants present | PRD 41 | `session_presence` events; elapsed computed from intervals | §10.1 |
| B24 | Nobody back within 15-min Buffer → Interrupted; Leftover rounds up to +10/20/30; >30 → Credit; <30 s ignored; applies whoever dropped | PRD 42–44, Further Notes | Pure `computeLeftover(lostSec)`; Therapist flat fee unchanged | §10.1 |
| B25 | Android call survives backgrounding | PRD 38 | Foreground service (notification) during live Session | §8 |
| B26 | Chat Summary generated at booking; Session Summary after End; templated, validated, report-not-diagnose | PRD 35, 45, 49 | `summary` module with JSON template + validator (replaces SOAP) | §11.3–11.4 |
| B27 | Patient Record = one server-rendered PDF growing per Session; Therapist Notes private to author | PRD 46–47 | PDF rebuilt on each summary; notes excluded from shared Records | §6 `record` |
| B28 | Audio deleted 7 days after summary is ready | PRD 50 | Daily purge job on R2 | §6 `jobs` |
| B29 | Therapist offline cache of Records, encrypted, app-private only | PRD 48 | AES key in Keystore (expo-secure-store); files in app documents dir | §8 |
| B30 | Prompted text AI: Therapist-approved system prompt + short Record summary + recent messages; no RAG/fine-tune/voice | ADR 0003 | `ai_config` table (prompt, word list, version); editable without release | §6 `chat` |
| B31 | Prompt/word list editable by operator **after Therapist approval** | PRD 54 | `ai_config.approved_by/approved_at`; only approved version is live | §7 |
| B32 | Push (booking, crisis, renewal) + app badge | PRD 34, Impl | `PushProvider` (Expo push) adapter | §6 `notify` |
| B33 | Android-only sideloaded APK from a homepage hosting terms/privacy/refund | ADR 0004 | Static homepage; release APK with R8; revisit before 2027 verification | §4 |
| B34 | Therapist flat fee per Session regardless of length | Further Notes | Not modelled in-app (paid outside) | — |
| B35 | No PHI in logs; no secrets in `EXPO_PUBLIC_*`; no LangChain; STT/LLM behind adapters | PROJECT_RULES | Logger redacts; providers via env on server only | §6 |

**Before real Patients (gates, not code):** Therapist signs off prompt + crisis word list and confirms child qualification; AI provider terms allow mental-health data and no training; replace free-tier provider accounts; CA advice on income. Tracked as slice S11.

---

## 3. Feature map

### 3.1 Patient / Guest

| Feature | Stories | Slice |
|---|---|---|
| Welcome with two doors ("I need therapy" / "I am a therapist") | — | S0 |
| Age gate, Guardian path, under-13 block | 2–3, 19–20 | S1 |
| Guest Trial Companion Chat (15 min, saved 24 h) | 1, 4–8 | S2 |
| Crisis Response (anywhere, anytime) | 9–14 | S3 |
| Google signup + 3 consents + privacy copy | 15–18 | S1 |
| Membership purchase, balance, refund, renewal reminder | 22–28 | S4 |
| Member Companion Chat (40 h metered) | 22, 27 | S2 |
| Book / reschedule Slots, Record-share consent | 30–33 | S5 |
| Join live Session, Drop/rejoin, Leftover Time | 36–44 | S6 |

### 3.2 Therapist

| Feature | Stories | Slice |
|---|---|---|
| Google sign-in as Therapist (allow-listed) | — | S1 |
| Weekly Availability + blocked dates | 29 | S5 |
| Booking push + badge, Chat Summary on booking | 34–35 | S5, S7, S8 |
| Run Session, End (only she can) | 36–39 | S6 |
| Session Summary, Therapist Note, Patient Record PDF | 45–47, 49 | S7 |
| Offline encrypted Record cache | 48 | S9 |
| Crisis alert push (no text) | 11–12 | S3, S8 |

### 3.3 Operator

| Feature | Stories | Slice |
|---|---|---|
| View payments, bookings, Session states, failures | 51–52 | S10 |
| Mark manual UPI payment, refunds, Session Credits | 15 (B15), 53 | S4, S10 |
| Publish Therapist-approved prompt / word list | 54 | S10 |

### 3.4 Out of scope (do not build)

Voice chat, RAG, fine-tuning; 3/12-month plans, auto-renew; iPhone, Play/App Store; phone login; Patients viewing summaries; on-call Sessions; chat for under-13s; group sessions; non-IST time zones; Patient data copy/deletion requests (backlog [#24](https://github.com/GourabSanyal/CaseScriptAI/issues/24)). The legacy on-device stack (ExecuTorch Whisper/Qwen, `poc.tsx`, `(onboarding)/model-download`, SOAP drafts) was out of scope and was removed in S0.2.

---

## 4. HLD — system context

```mermaid
flowchart LR
  subgraph Phone["Android phone (APK)"]
    App["HereForYou app<br/>Expo RN · Router · Zustand"]
    FGS["Foreground service<br/>(live call)"]
    Cache["Encrypted Record cache<br/>key in Keystore"]
  end

  subgraph Web["Static homepage"]
    Home["APK download · Terms · Privacy · Refund"]
  end

  subgraph Supa["Supabase (Mumbai)"]
    Auth["Auth (Google)"]
    DB[("Postgres + RLS")]
  end

  subgraph API["cloud-api (Render, Node/TS)"]
    HTTP["HTTP routes"]
    Jobs["Job queue + workers<br/>STT · summary · PDF · purge · reminders"]
  end

  LK["LiveKit Cloud<br/>rooms + egress"]
  R2[("Cloudflare R2<br/>audio · PDFs")]
  LLM["LLM API (Groq Llama)<br/>chat · risk · summaries"]
  STT["STT API (Groq Whisper)"]
  RZP["Razorpay / manual UPI"]
  Push["Expo push → FCM"]
  Op["Operator (SQL views / admin page)"]

  Home -->|download| App
  App -->|Google OAuth| Auth
  App -->|JWT| HTTP
  App -->|WebRTC| LK
  HTTP --> DB
  HTTP --> LLM
  HTTP --> RZP
  HTTP -->|mint token, start/stop egress| LK
  LK -->|webhooks: join/leave| HTTP
  LK -->|egress audio| R2
  Jobs --> STT
  Jobs --> LLM
  Jobs --> R2
  Jobs --> DB
  Jobs --> Push
  RZP -->|webhook| HTTP
  Push --> App
  Op --> DB
```

**Trust boundaries:** the app holds only the user's Supabase JWT and LiveKit room token. All provider keys (LLM, STT, LiveKit, R2, Razorpay, Supabase service key) live in cloud-api env on Render. The app talks to Supabase **only for Auth**; all data reads/writes go through cloud-api, which uses the caller's JWT so RLS still applies (service key reserved for background jobs).

### 4.1 Deployment

| Component | Host | Notes |
|---|---|---|
| cloud-api | Render web service (`render.cloud-mvp.yaml`) | Bind `0.0.0.0:$PORT`; filesystem ephemeral → nothing written locally |
| Workers | Same process at launch (in-process queue backed by `jobs` table) | Split to Render worker when load needs it |
| Postgres + Auth | Supabase, `ap-south-1` | Migrations in `apps/cloud-api/src/db/migrations/` |
| Media | LiveKit Cloud + R2 | Egress writes audio to R2 |
| Homepage | Static host (Render static site) | Hosts APK + legal pages |
| App | Release APK, R8 on, `console.log` stripped | Sideloaded |

---

## 5. HLD — user flows

### 5.1 Patient / Guest

```mermaid
flowchart TD
  W[Welcome] -->|I need therapy| Age[Age gate]
  Age -->|under 13| G13[Guardian signup · chat disabled]
  Age -->|13–17| G18[Guardian signup + consent + pay]
  Age -->|18+| Trial[Guest Trial chat · 15 min]
  Trial -->|any message| CC{Crisis check}
  CC -->|risk| CR[Crisis Response<br/>14416 · 112]
  CC -->|ok| Trial
  Trial -->|time up| SU[Google signup]
  SU --> Cons[3 consents]
  Cons -->|claim guest chat| PH[Patient home]
  PH --> Buy[Buy Membership ₹3,499]
  Buy --> MH[Member home<br/>balance: Sessions · Credits · chat hours]
  MH --> Chat[Companion Chat · 40 h]
  MH --> Book[Book Slot · soonest first]
  Book -->|other Therapist| Share{Share Record?}
  Book --> Up[Upcoming Session]
  Up --> Live[Live Session]
  Live -->|Drop| Buf[Buffer 15 min]
  Buf -->|rejoin| Live
  Buf -->|nobody back| Int[Interrupted → Leftover / Credit]
  Live -->|Therapist Ends| Done[Session done]
  G18 --> PH
```

### 5.2 Therapist

```mermaid
flowchart TD
  W[Welcome] -->|I am a therapist| TL[Google sign-in · allow-listed]
  TL --> TH[Today: upcoming Sessions · alerts badge]
  TH --> Hours[Availability + blocked dates]
  TH --> Pts[Patients]
  Pts --> Rec[Patient Record PDF<br/>Chat Summary + Session Summaries]
  Rec --> Off[(Encrypted offline cache)]
  TH --> Live[Join Session]
  Live -->|End| Proc[Summary processing loader]
  Proc --> SS[Session Summary + Therapist Note]
  SS --> Rec
  Push[Push: booking · crisis · reminders] --> TH
```

---

## 6. LLD — backend modules (`apps/cloud-api/src`)

Target layout. ✅ = exists today and is reused; 🆕 = to build; ♻️ = exists, must change.

```text
src/
├── index.ts                      ✅ Supabase JWT verify + pool
├── http/
│   ├── router.ts                 ✅ health, JWT gate, 404
│   ├── routes-profile.ts         ✅ S1.2 POST /profile
│   ├── routes-consents.ts        ✅ S1.5 GET/PUT /consents
│   ├── routes-chat.ts            🆕 /trial, /chat
│   ├── routes-membership.ts      🆕 /membership, /payments, webhooks
│   ├── routes-booking.ts         🆕 /availability, /slots, /bookings
│   ├── routes-session.ts         ✅ join/token/end/status; invite routes removed
│   ├── routes-record.ts          🆕 /patients/:id/record, /notes
│   ├── routes-operator.ts        🆕 read-only views + manual actions
│   └── webhooks.ts               🆕 LiveKit + Razorpay (signature-verified)
├── modules/                      domain logic, pure where possible, Result<T>
│   ├── profile/                  ✅ S1.2 role, age band, Guardian
│   ├── consents/                 ✅ S1.5 three independent consents
│   ├── trial/                    🆕 device trial, guest chat claim
│   ├── chat/                     🆕 context builder, metering
│   ├── crisis/                   🆕 keyword matcher + classifier orchestration
│   ├── membership/               🆕 plan, refund window, credits, entitlement
│   ├── booking/                  🆕 slot generator, reschedule, reservation span
│   ├── session/                  ♻️ state machine + drop clock + leftover
│   ├── summary/                  ✅ stub prompt + validator (full templates in S7)
│   ├── record/                   🆕 Patient Record PDF composer
│   ├── notify/                   🆕 push + badge counts
│   └── ai-config/                🆕 versioned prompt + word list
├── providers/                    adapters; fakes in tests
│   ├── realtime-provider.ts      ✅ LiveKit + R2 egress
│   ├── stt-provider.ts           ✅ Groq Whisper
│   ├── llm-provider.ts           ✅ Groq Llama (chat, classifier, summaries)
│   ├── payment-provider.ts       🆕 razorpay | manual_upi
│   ├── push-provider.ts          🆕 Expo push
│   ├── storage-provider.ts       🆕 R2 get/put/delete (audio, PDFs)
│   └── pdf-renderer.ts           🆕 server-side HTML→PDF
├── services/
│   ├── job-queue.ts              ✅ persisted to `jobs`
│   ├── stt-worker.ts             ✅
│   ├── llm-worker.ts             ✅ calls summary stub
│   ├── session-service.ts        ♻️ replace InMemorySessionStore with Supabase repo
│   ├── auth-token.ts             ✅ verify Supabase JWT via `/auth/v1/user`
│   └── scheduler.ts              ✅ tick loop (buffer/purge jobs later)
└── db/
    ├── supabase.ts               ✅ pg pool + env; JWT checked via Auth `/user`
    └── migrations/               ✅ 100–105 §7.1 tables + job queue; 110 RLS; 001–003 unused on Supabase
```

Removed in S0/S6: `soap-prompt.ts`, `validate-structured-note.ts` (SOAP), `/dev/login`, invite codes (`session_invites`) — Sessions now come from bookings, not invites.

### 6.1 Module dependency (allowed direction only)

```mermaid
flowchart LR
  http --> modules
  http --> services
  services --> modules
  services --> providers
  modules --> db
  services --> db
  subgraph modules
    crisis --> aiconfig[ai-config]
    chat --> crisis
    chat --> membership
    chat --> trial
    booking --> membership
    session --> booking
    session --> membership
    summary --> aiconfig
    record --> summary
    notify
  end
```

Modules never import providers directly; services inject them. Modules never import `http`.

### 6.2 Key pure functions (unit-tested, no I/O)

| Function | Rule | Decision |
|---|---|---|
| `matchCrisisKeywords(text, list)` | case/diacritic-insensitive, Hinglish transliteration variants | B3 |
| `decideCrisis({keyword, classifier})` | OR; classifier timeout ⇒ treat as risk-unknown → keyword result only, log metric | B3 |
| `trialRemaining(trial, now)` | 900 s total per device | B5 |
| `entitlement(profile, membership, trial)` | `crisis_only` · `trial` · `member` · `expired` · `blocked_under_13` | B2, B7, B16 |
| `canRefund(membership, sessions, now)` | ≤3 days and no Session reached `live` | B13 |
| `generateSlots(availability, blocked, bookings, now)` | IST, +1 h…+14 d, 60-min starts, sorted soonest | B17, B20 |
| `reservationSpan(leftoverMin)` | 60 + leftover + 15 | B20 |
| `canReschedule(booking, now)` | `starts_at - now ≥ 24 h` | B18 |
| `elapsedSeconds(presenceEvents)` | sum of intervals where both present | B23 |
| `computeLeftover(lostSec)` | `<30 s → 0`; `≤600 → 10`; `≤1200 → 20`; `≤1800 → 30`; else `credit` | B24 |
| `validateSummary(json, kind)` | template fields present; no diagnosis terms | B26 |

---

## 7. LLD — data model (Supabase Postgres)

### 7.1 ERD

```mermaid
erDiagram
  profiles ||--o{ consents : gives
  profiles ||--o| profiles : "guardian_of"
  profiles ||--o{ memberships : buys
  memberships ||--o{ payments : "paid by"
  profiles ||--o{ session_credits : owed
  profiles ||--o{ chats : owns
  trials ||--o| chats : "guest chat"
  chats ||--o{ chat_messages : has
  chats ||--o{ crisis_events : raises
  profiles ||--o{ availability_rules : "therapist sets"
  profiles ||--o{ blocked_dates : "therapist sets"
  profiles ||--o{ bookings : "patient books"
  bookings ||--|| sessions : becomes
  sessions ||--o{ session_presence : logs
  sessions ||--o| summaries : "session summary"
  profiles ||--o{ summaries : "chat summary"
  summaries ||--o{ therapist_notes : annotated
  profiles ||--o| patient_records : has
  profiles ||--o{ record_shares : grants
  profiles ||--o{ push_tokens : registers
  jobs }o--|| sessions : processes

  profiles {
    uuid id PK "= auth.users.id"
    text role "patient|therapist|guardian|operator"
    text age_band "under_13|13_17|18_plus"
    uuid guardian_id FK
    uuid current_therapist_id FK
    text display_name
  }
  consents {
    uuid patient_id FK
    text kind "terms|share_chat_summary|record_sessions"
    bool granted
    timestamptz at
  }
  trials {
    text device_hash PK
    int used_seconds
    timestamptz started_at
    uuid chat_id FK
  }
  chats {
    uuid id PK
    uuid patient_id FK "null for guest"
    timestamptz expires_at "guest only: +24h"
    int metered_seconds
  }
  chat_messages {
    uuid id PK
    uuid chat_id FK
    text author "patient|ai|system"
    text body
    bool crisis
    timestamptz at
  }
  crisis_events {
    uuid id PK
    uuid chat_id FK
    text trigger "keyword|classifier|both"
    bool therapist_notified
  }
  memberships {
    uuid id PK
    uuid patient_id FK
    timestamptz starts_at
    timestamptz ends_at
    int sessions_left "4"
    int chat_seconds_left "144000"
    text status "pending|active|expired|refunded"
  }
  payments {
    uuid id PK
    uuid membership_id FK
    text provider "razorpay|manual_upi"
    int amount_paise "349900"
    text status "created|paid|refunded|failed"
    text provider_ref
  }
  session_credits {
    uuid id PK
    uuid patient_id FK
    text reason "interrupted|therapist_cancel|operator"
    timestamptz expires_at
    uuid used_by_booking FK
  }
  availability_rules {
    uuid therapist_id FK
    int weekday
    int start_min
    int end_min
  }
  blocked_dates {
    uuid therapist_id FK
    date day
  }
  bookings {
    uuid id PK
    uuid patient_id FK
    uuid therapist_id FK
    timestamptz starts_at
    int leftover_min
    text paid_with "membership|credit"
    text status "booked|rescheduled|cancelled|completed"
  }
  sessions {
    uuid id PK
    uuid booking_id FK
    text status "see 10.1"
    bool recording_enabled
    int elapsed_sec
    timestamptz buffer_ends_at
    text audio_key
  }
  session_presence {
    uuid session_id FK
    uuid user_id FK
    text event "join|leave"
    timestamptz at
  }
  summaries {
    uuid id PK
    text kind "chat|session"
    uuid patient_id FK
    uuid therapist_id FK
    uuid session_id FK
    jsonb body
  }
  therapist_notes {
    uuid id PK
    uuid summary_id FK
    uuid therapist_id FK
    text body
  }
  patient_records {
    uuid patient_id PK
    text pdf_key
    int version
  }
  record_shares {
    uuid patient_id FK
    uuid therapist_id FK
    timestamptz granted_at
  }
  push_tokens {
    uuid user_id FK
    text token
  }
  ai_config {
    int version PK
    text system_prompt
    jsonb crisis_words
    text approved_by
    timestamptz approved_at
    bool live
  }
  jobs {
    uuid id PK
    text kind "stt|session_summary|chat_summary|record_pdf|purge_audio|purge_guest|reminder"
    text ref_id
    int attempts
    text status
    jsonb payload
  }
```

### 7.2 Row-level access (RLS)

"Treating Therapist" = `profiles.current_therapist_id` for the Patient, **or** a Therapist with a `record_shares` row for that Patient.

| Table | Patient (self / Guardian of) | Therapist | Operator | Server jobs |
|---|---|---|---|---|
| profiles | read own; writes only through `POST /profile`, role fixed at signup | read own Patients | read id/role only | all |
| consents | read/write own | read own Patients | ✗ | all |
| chats, chat_messages | read/write own | read (treating) | ✗ | all |
| crisis_events | ✗ | read (treating) | count only (view) | all |
| memberships, payments, session_credits | read own | ✗ | read; manual mark via API | all |
| availability_rules, blocked_dates | read (via slots API) | write own | read | all |
| bookings, sessions | read own | read own | read (status fields only, view) | all |
| summaries | ✗ (PRD: Patients don't view) | read (treating) | ✗ | all |
| therapist_notes | ✗ | read/write **own authored only** | ✗ | all |
| patient_records | ✗ | read (treating) | ✗ | all |
| ai_config | ✗ | read live | write draft; publish requires approval fields | all |

Explicit tests required (S1.4): Therapist A cannot read Therapist B's Patient; operator cannot select chats/summaries/notes/records; Guest chat unreadable by anyone after claim except owner + treating Therapist.

---

## 8. LLD — mobile app (`apps/CaseScriptAI/src`)

Layers: `app/` (screens) → `stores/` (Zustand) → `services/` (HTTP/LiveKit/storage). Screens never call services or providers directly. Serene Clinical design tokens from `constants/theme.ts`; API-bound actions show `ApiLoader` (not on chat — chat uses inline typing state).

### 8.1 Target routes (Expo Router)

```mermaid
flowchart TD
  root["_layout (auth gate + crisis sheet)"] --> auth["(auth)"]
  root --> guest["(guest)"]
  root --> patient["(patient)"]
  root --> therapist["(therapist)"]
  auth --> welcome & age_gate[age-gate] & guardian & google_signin[google-signin] & consents
  guest --> trial_chat[trial-chat] & trial_ended[trial-ended]
  patient --> p_home[home] & chat & membership & book & bookings & p_session["session/[id]"] & p_account[account]
  therapist --> today & hours & patients & record["patients/[id]"] & t_session["session/[id]"] & summary["summary/[id]"] & t_account[account]
```

Today (after S1.5): `(auth)/welcome|therapist-login|age-gate|guardian|consents|patient-join|login|signup`, `(guest)/trial-chat|trial-ended`, `(patient)/home|chat|membership|book|bookings|account|session/[id]|waiting-room`, `(therapist)/today|hours|patients|patients/[id]|session/[id]|summary/[id]|account`, plus leftover `cloud/{therapist,patient,call}` until S6. Google sign-in uses Supabase Auth; the session JWT lives in secure store. Signed-in Therapists go to `/(therapist)/today`; Patients and Guardians go to `/(auth)/consents` after signup, then `/(patient)/home`. A signed-in user with no role goes to `/(auth)/age-gate`.

Crisis sheet is mounted at root so it can appear over any screen, including unauthenticated ones (B2).

### 8.2 Stores and services

| Store | Service(s) | Owns |
|---|---|---|
| `auth-store` ♻️ | `auth-service` (Supabase Auth) | session, role |
| `consent-store` ✅ | `consent-service` | terms, share Chat Summary, record Sessions |
| `trial-store` 🆕 | `chat-service` | device hash, seconds left |
| `chat-store` 🆕 | `chat-service` | messages, sending, crisis flag |
| `crisis-store` 🆕 | static content | sheet visibility (never gated) |
| `membership-store` 🆕 | `membership-service`, Razorpay checkout | balance, status, refund eligibility |
| `booking-store` 🆕 | `booking-service` | slots, bookings, reschedule |
| `availability-store` 🆕 | `booking-service` | Therapist hours/blocked dates |
| `live-call-store` ✅♻️ | `live-call-service`, `livekit-room` ✅ | room state; add Drop/rejoin, remaining time |
| `record-store` 🆕 | `record-service`, `record-cache` | summaries, notes, PDF, offline cache |
| `notify-store` 🆕 | `push-service` | token registration, badge count |

Platform pieces: device hash = random UUID in `expo-secure-store` (not hardware ID); foreground service via LiveKit RN + Android `FOREGROUND_SERVICE_MICROPHONE/CAMERA` permissions; Record cache uses AES-GCM (`react-native-aes-gcm-crypto`) with key in secure store, files under app documents dir only.

---

## 9. LLD — API surface (cloud-api)

All routes JSON; auth = `Authorization: Bearer <Supabase JWT>` unless marked. Errors `{ error: code }`. Idempotency key header on POSTs that charge or book.

| Method + path | Who | Purpose | Rules |
|---|---|---|---|
| `GET /health` | public | liveness | |
| `GET /crisis/resources` | public | helpline numbers + copy | never gated (B2) |
| `POST /trial/start` | public (device hash) | create/resume Trial | once per device (B5) |
| `POST /trial/message` | public (device hash) | Guest chat turn | crisis first; 900 s cap; under-13 rejected |
| `POST /trial/claim` | patient | attach guest chat at signup | within 24 h (B6) |
| `POST /profile` | auth | role (fixed at signup, change → 409 `role_locked`), age band, guardian link | B7 · ✅ S1.2 |
| `GET /consents` | patient/guardian | read 3 consents | B9 · ✅ S1.5 |
| `PUT /consents` | patient/guardian | set 3 consents | B9 · ✅ S1.5 |
| `POST /chat/message` | patient | Member chat turn | crisis → entitlement → LLM; meter (B12, B16) |
| `GET /chat` | patient | history | |
| `GET /membership` | patient | balance, credits, refund eligibility | |
| `POST /membership/checkout` | patient | create Razorpay order / manual UPI intent | B15 |
| `POST /webhooks/razorpay` | Razorpay (signed) | mark paid → activate | |
| `POST /membership/refund` | patient | request refund | B13 |
| `GET/PUT /availability` | therapist | weekly hours + blocked dates | IST (B17) |
| `GET /slots` | patient (member) | open Slots, soonest first | B17 |
| `POST /bookings` | patient | book Slot (+ `shareRecord`) | consumes credit/session; triggers Chat Summary (B26) |
| `PATCH /bookings/:id` | patient | reschedule/cancel | ≥24 h (B18) |
| `POST /sessions/:id/token` | participant | LiveKit token; therapist start egress if recording | ♻️ from `/realtime-token` |
| `POST /sessions/:id/end` | therapist | End | only therapist (B22) |
| `GET /sessions/:id/status` | participant | status, remaining sec, buffer | ✅ shape reused |
| `POST /webhooks/livekit` | LiveKit (signed) | participant join/leave → presence | B23 |
| `GET /patients` | therapist | treating list | |
| `GET /patients/:id/record` | therapist | signed PDF URL + summaries | RLS |
| `PUT /summaries/:id/note` | therapist | own Therapist Note | B27 |
| `POST /push/token` | auth | register push token | |
| `GET /operator/overview` | operator | payments, bookings, statuses, failures | B11 |
| `POST /operator/payments/:id/mark-paid` | operator | manual UPI | B15 |
| `POST /operator/refunds`, `/operator/credits` | operator | manual remedies | PRD 53 |
| `POST /operator/ai-config` | operator | draft/publish prompt + words | approval required (B31) |

---

## 10. LLD — state machines

### 10.1 Session (extends existing `session-state-machine.ts`)

```mermaid
stateDiagram-v2
  [*] --> scheduled: booking created
  scheduled --> live: both joined
  live --> paused: Drop (participants < 2)
  paused --> live: rejoin within Buffer
  paused --> interrupted: Buffer (15 min) expires
  live --> ending: Therapist End
  paused --> ending: Therapist End
  interrupted --> [*]: computeLeftover → next booking +10/20/30 or Session Credit
  ending --> recording_finalizing: recording on
  ending --> closed: recording off / not both consented
  recording_finalizing --> queued
  queued --> stt_running
  stt_running --> llm_running
  llm_running --> pdf_running
  pdf_running --> ready
  stt_running --> failed
  llm_running --> failed
  pdf_running --> failed
  failed --> queued: retry (max 3)
  ready --> [*]: +7 days purge audio
  closed --> [*]
```

`scheduled → missed` if nobody joins within Buffer after start (treated as Interrupted with full time lost → Session Credit). Clock: `remaining = (60 + leftover_min)*60 − elapsedSeconds(presence)`; at 0 the app shows "time up" but only the Therapist Ends.

### 10.2 Membership

```mermaid
stateDiagram-v2
  [*] --> pending: checkout created
  pending --> active: payment paid (webhook or operator mark)
  pending --> [*]: abandoned (24 h)
  active --> refunded: refund ≤3 days and no live Session
  active --> expired: ends_at reached
  expired --> active: manual renewal paid
  note right of active
    reminder push at ends_at − 3 days
    chat metered vs chat_seconds_left
    Session Credits outlive membership by 30 days
  end note
```

### 10.3 Entitlement (evaluated per chat turn, **after** crisis check)

```mermaid
flowchart LR
  M[message] --> C{crisis?}
  C -->|yes| CR[Crisis Response + flag + notify]
  C -->|no| A{age band}
  A -->|under_13| X[blocked: chat disabled]
  A --> S{signed in?}
  S -->|no| T{trial seconds left?}
  T -->|yes| LLM[LLM reply]
  T -->|no| SU[signup prompt]
  S -->|yes| MB{active membership & chat seconds left?}
  MB -->|yes| LLM
  MB -->|no| PW[membership prompt]
```

---

## 11. LLD — key sequences

### 11.1 Chat turn with Crisis Response

```mermaid
sequenceDiagram
  participant App
  participant API as cloud-api
  participant Cr as crisis module
  participant L as LlmProvider
  participant DB
  participant P as PushProvider
  App->>API: POST /chat/message {text}
  API->>Cr: matchCrisisKeywords(text, liveWords)
  API->>L: classify risk (separate prompt, parallel)
  Cr-->>API: keywordHit
  L-->>API: risk level
  alt crisis
    API->>DB: insert message(crisis) + crisis_event
    API->>P: notify treating Therapist {type:crisis} (no text)
    API-->>App: {crisis:true, resources}
    App->>App: open crisis sheet (14416 · 112)
  else no crisis
    API->>API: entitlement check
    API->>L: chat(system prompt + record summary + recent msgs)
    L-->>API: reply
    API->>DB: store messages, meter seconds
    API-->>App: {reply}
  end
```

### 11.2 Guest Trial → signup claim

```mermaid
sequenceDiagram
  participant App
  participant API
  participant SB as Supabase Auth
  App->>API: POST /trial/start {deviceHash}
  API-->>App: {chatId, secondsLeft:900}
  App->>API: POST /trial/message ...(repeat)
  API-->>App: {trialEnded:true}
  App->>SB: Google sign-in
  SB-->>App: JWT
  App->>API: PUT /consents
  App->>API: POST /trial/claim {deviceHash}
  API-->>App: chat re-owned (expires_at cleared)
  Note over API: unclaimed guest chats purged at expires_at
```

### 11.3 Booking → Chat Summary → Therapist push

```mermaid
sequenceDiagram
  participant App
  participant API
  participant DB
  participant Q as jobs
  participant L as LlmProvider
  participant P as Push
  App->>API: GET /slots
  API-->>App: soonest-first Slots
  App->>API: POST /bookings {slot, shareRecord}
  API->>DB: tx: lock slot, consume credit or session, booking+session rows, record_shares?
  API->>Q: enqueue chat_summary (if consent share_chat_summary)
  API->>P: Therapist booking push + badge
  API-->>App: booking
  Q->>L: chat summary template
  Q->>DB: summaries(kind=chat) → enqueue record_pdf
```

### 11.4 End → Session Summary → Patient Record

```mermaid
sequenceDiagram
  participant T as Therapist app
  participant API
  participant LK as LiveKit
  participant Q as jobs
  participant S as SttProvider
  participant L as LlmProvider
  participant R2
  T->>API: POST /sessions/:id/end
  API->>LK: stop egress
  API->>API: completeness gate (existing)
  API->>Q: enqueue stt (only if both consented to recording)
  Q->>R2: get audio
  Q->>S: transcribe
  Q->>L: session summary template
  Q->>Q: validateSummary → store
  Q->>R2: render + put Patient Record PDF (version+1)
  Q->>T: push "Summary ready"
  Note over Q,R2: purge_audio job at ready + 7 days
```

---

## 12. Cross-cutting invariants

- **Safety:** Crisis path has no dependency on auth, payment, LLM availability (keyword path works offline from the LLM; app shows helplines even if the API is down).
- **Privacy:** no PHI (chat text, summaries, transcripts, audio keys, names) in logs or push payloads; operator never sees clinical data; offline cache never in shared storage.
- **Secrets:** only on the server; app gets `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, Razorpay **key id** only.
- **Time:** all scheduling in IST (`Asia/Kolkata`), stored as `timestamptz`.
- **Idempotency:** payments, bookings, End and jobs are idempotent (existing `IdempotentJobQueue` pattern).
- **Providers swappable:** LLM/STT/realtime/payment/push/PDF behind adapters; tests use fakes; no LangChain.
- **UI:** Serene Clinical tokens; no hex in screens; `ApiLoader` on API actions (not chat); light motion budget.
- **Code standards:** see `PROJECT_RULES.md` (TDD gate, `Result<T>`, kebab-case, 115–150-line files, `@/` imports).

## 13. Open questions (decide, then record in §2 + ADR if hard to reverse)

1. Member chat retention period (Guest = 24 h is decided; Member history length is not).
2. Who becomes `current_therapist_id` — Therapist of most recent booking (assumed) or first booking.
3. Membership start: at payment (assumed) or at first Session.
4. PDF renderer choice on Render free tier (HTML→PDF lib vs hosted API) — spike in S7.
5. Missed Session (nobody joins) policy for Therapist no-show vs Patient no-show — assumed Session Credit for both.

## 14. Naming

Product name is **HereForYou** (Stitch designs, app display name, logo text, splash, permission prompts, docs). Technical identifiers still say CaseScriptAI on purpose, because changing them breaks installs, stored data or sign-in redirects:

| Identifier | Current value | Rename when |
|---|---|---|
| GitHub repo, `apps/CaseScriptAI/` folder, `casescriptai` workspace | CaseScriptAI | Optional; any time (update all doc paths + commands together) |
| Android package / iOS bundle ID | `com.casescriptai.app` / `com.g.casescriptai` | Before the first real APK (S11.7) — changes app identity |
| Deep-link scheme (`app.json`, Google sign-in hook) | `hereforyou` | Done in S1.1 |
| Expo `slug`, Gradle `rootProject.name` | CaseScriptAI | With S11.7 |
| Local storage keys (MMKV, secure store, SQLite) | `casescriptai.*` | Never on live installs without a migration; legacy ones go away in S0.2 |
| Render service | `casescriptai-cloud-api` | Only with a new service + URL swap |
