# HereForYou — Slices

> Build tracker for Companion Chat + Membership + Therapist Sessions. **This file is the only memory between chats** (see `.ai/skills/resume-slice`).
> What/why: [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) (decision IDs `B#` and sections `§#` below point there). Words: [`CONTEXT.md`](../CONTEXT.md). How: [`PROJECT_RULES.md`](../PROJECT_RULES.md).

## Rules

- One slice `IN PROGRESS` at a time; each slice on a different branch `feat/sN-<slug>` off `dev`.
- This file is the source of truth for slice and sub-slice status. The PRD **Build progress** table is the overall GitHub view only: slice name, `Done` or `Not started`, and the PR link.
- After a slice finishes, in order: mark the slice `DONE` here, open a PR from that slice branch into `dev`, then set that PRD table row to `Done` with the PR link. Do not comment progress on the PRD.
- While a slice is underway, the PRD table may still say `Not started`. After the PR is open, this file and the PRD row must match before the next slice starts.
- Sub-slice: set `IN PROGRESS` + test plan **before** code → `DONE` with test + impl paths **only when green**.
- Backend tests: `apps/cloud-api/src/__tests__/` through the HTTP API with fake providers (`yarn cloud:test`). Mobile tests: `apps/CaseScriptAI/src/__tests__/` on stores with mocked services (`yarn workspace casescriptai test`). Screens: manual check on a physical Android phone.
- If a sub-slice changes behaviour, data, routes or providers, update the matching diagram/table in `ARCHITECTURE.md` in the same commit (ARCHITECTURE §0).
- New work that isn't listed here → add a sub-slice first, then code.

## Overview

| Slice | Name | Status | Depends on |
|---|---|---|---|
| S0 | Foundation & cleanup | DONE | — |
| S1 | Auth, roles & consent | IN PROGRESS | S0 |
| S2 | Crisis Response | TODO | S0 |
| S3 | Guest Trial & Companion Chat | TODO | S1, S2 |
| S4 | Membership & payments | TODO | S1 |
| S5 | Availability & booking | TODO | S4 |
| S6 | Live Sessions | TODO | S5 |
| S7 | Summaries & Patient Record | TODO | S3, S6 |
| S8 | Notifications | TODO | S2, S5, S7 |
| S9 | Therapist offline Record cache | TODO | S7 |
| S10 | Operator | TODO | S4, S6 |
| S11 | Launch readiness | TODO | S1–S10 |

```mermaid
flowchart LR
  S0 --> S1 & S2
  S1 --> S3 & S4
  S2 --> S3 & S8
  S4 --> S5 --> S6
  S3 & S6 --> S7
  S5 & S7 --> S8
  S7 --> S9
  S4 & S6 --> S10
  S8 & S9 & S10 --> S11
```

Critical path to the first paying Patient: S0 → S1 → S2 → S3 → S4 → S5 → S6 → S7. S8–S10 can run in any order once their dependencies are done.

---

## Slice 0: Foundation & cleanup
Status: DONE
Branch: feat/s0-foundation
Issue: —
Depends on: —

Goal: one clean codebase on the new stack — Serene Clinical UI, no on-device leftovers, Supabase wired, backend split into modules (ARCHITECTURE §6, §7, §8).

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 0.1 | Serene Clinical restyle of all live screens; `ApiLoader` for API actions (not chat); light motion | DONE | `src/__tests__/utils/api-loader.test.ts`, `src/__tests__/constants/theme-tokens.test.ts`, `src/__tests__/ui-design-guardrails.test.ts` | `src/components/{api-loader,secondary-button,brand-mark,gradient-button}.tsx`, `src/constants/{theme,motion}.ts` |
| 0.2 | Remove legacy on-device product: `poc.tsx`, `explore.tsx`, `(onboarding)/*`, `(app)/*` note-taker, ExecuTorch/FFmpeg services + stores, `paywall.tsx`; drop unused deps | DONE | `src/__tests__/legacy-removal.test.ts`, `src/__tests__/ui-design-guardrails.test.ts`, `src/__tests__/h8-guardrails.test.ts` | `src/app/{_layout,index}.tsx`, `src/services/storage/boot-storage.ts`, `package.json`, `app.json` |
| 0.3 | Supabase project (Mumbai) + schema migrations for all §7.1 tables (RLS comes in 1.4); env template | DONE | `apps/cloud-api/src/__tests__/s0-supabase-schema.test.ts` | `apps/cloud-api/src/db/migrations/100_*.sql`–`104_*.sql`, `db/supabase.ts`, `db/migrate.ts`, `.env.example` |
| 0.4 | Split `c1-routes.ts` into `http/router.ts` + route files; auth middleware verifies Supabase JWT; remove `/dev/login` and invite codes | DONE | `apps/cloud-api/src/__tests__/router.test.ts` | `http/router.ts`, `http/routes-session.ts`, `services/auth-token.ts` |
| 0.5 | Persist `IdempotentJobQueue` to the `jobs` table; `scheduler.ts` tick loop | DONE | `apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts`, `apps/cloud-api/src/__tests__/s0-job-queue.test.ts` | `services/job-queue.ts`, `services/scheduler.ts`, `db/migrations/105_job_queue.sql` |
| 0.6 | Mobile route skeleton `(auth)`, `(guest)`, `(patient)`, `(therapist)` with placeholder screens + role-based redirect in root `_layout` | DONE | `apps/CaseScriptAI/src/__tests__/stores/auth-store.test.ts` | `src/app/**/_layout.tsx`, `src/utils/home-href.ts`, placeholder screens |
| 0.7 | Remove SOAP (`soap-prompt.ts`, `validate-structured-note.ts`) behind a `summary` module stub so workers still compile | DONE | `apps/cloud-api/src/__tests__/c5-llm-worker.test.ts` | `modules/summary/stub.ts`, `workers/llm-worker.ts` |

### Handoff
- Last done: Slice 0 DONE. 0.4 router + Supabase JWT. 0.5 jobs table + scheduler. 0.6 route skeletons. 0.7 SOAP removed. `yarn cloud:test`: 38 passed. `yarn workspace casescriptai test`: 25 suites / 75 tests passed.
- Next step: Slice 0 is `Done` on the PRD with PR #22. Start Slice 1 at 1.1 on `feat/s1-auth-consent`. After Slice 1 finishes: mark it `DONE` here, open the PR, then set the PRD Build progress row to `Done` with that PR link.
- Gotchas: `theme.ts` imports `global.css`, which Jest can't parse — tests read it as text. Clerk + demo auth stay until S1. `/dev/login` is gone from cloud-api; the old mobile cloud client still calls it until S1. MMKV encryption still boots from `_layout`. Phone API URL must be the computer LAN IP, not `127.0.0.1`. Direct `DATABASE_URL` is IPv6-only. RLS stays off until 1.4. Role on each request comes from `profiles.role`; no profile → session routes 403. `jobs.payload` holds the STT audio key. Placeholder screens are not the Stitch source of truth.

---

## Slice 1: Auth, roles & consent
Status: IN PROGRESS
Branch: feat/s1-auth-consent
Issue: —
Depends on: Slice 0

Decisions: B7, B8, B9, B10, B11 · ARCHITECTURE §7.2, §9.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 1.1 | Mobile Google sign-in via Supabase Auth; replace Clerk + `cloud-auth-service`; session kept in secure store; switch deep-link scheme to `hereforyou` (ARCHITECTURE §14) | DONE | `src/__tests__/stores/auth-store.test.ts`, `src/__tests__/services/auth/auth-service.test.ts` | `services/auth-service.ts`, `services/auth/auth-storage.ts`, `stores/auth-store.ts` |
| 1.2 | `POST /profile`: role, age band, Guardian link; Therapist role only via server allow-list | DONE | `apps/cloud-api/src/__tests__/profile.test.ts` | `modules/profile/`, `http/routes-profile.ts` |
| 1.3 | Age gate + Guardian screens (under 18 → Guardian creates account; under 13 → chat disabled) | DONE | `src/__tests__/utils/age-gate.test.ts` | `(auth)/age-gate.tsx`, `(auth)/guardian.tsx`, `utils/age-gate.ts` |
| 1.4 | RLS policies for every table per §7.2 + explicit access tests | DONE | `apps/cloud-api/src/__tests__/rls.test.ts` | `migrations/110_rls.sql`, `migrations/111_lock_profile_writes.sql` |
| 1.5 | `PUT /consents` (terms, share Chat Summary, record Sessions) + consent screen + recording toggle in account | DONE | `apps/cloud-api/src/__tests__/consents.test.ts`, `src/__tests__/stores/consent-store.test.ts` | `modules/consents/`, `http/routes-consents.ts`, `(auth)/consents.tsx`, `(patient)/account.tsx` |
| 1.6 | Truthful privacy copy (encryption, Therapist-only, AI processing) | IN PROGRESS | Test plan: `src/__tests__/account-privacy.test.ts` — Account states HTTPS + Mumbai storage, Therapist-only clinical access, hosted AI processing, and has no data copy/deletion links. Manual: same copy on a physical Android phone. | `(patient)/account` |

### Handoff
- Last done: 1.1–1.5 DONE. Story 21 data copy/deletion deferred to backlog [#24](https://github.com/GourabSanyal/CaseScriptAI/issues/24). Account data-request links and `data-request.ts` removed; `account-privacy.test.ts` covers the remaining copy.
- Next step: On a physical Android phone, open Patient Account and confirm the privacy copy (HTTPS/Mumbai, Therapist-only clinical access, hosted AI). Then mark 1.6 and Slice 1 `DONE` in this file, open a PR from `feat/s1-auth-consent` into `dev`, and set PRD issue 21 Build progress Slice 1 to `Done` with that PR link.
- Gotchas: 1.6 stays `IN PROGRESS` until that phone check. Use Session pooler `DATABASE_URL` on this Mac (direct host is IPv6-only); current pooler host is `aws-0-eu-west-1`, while docs still say Mumbai. Phone Google sign-in still needs `EXPO_PUBLIC_SUPABASE_URL` + anon key in `apps/CaseScriptAI/.env`, Google provider, and redirect `hereforyou://auth/callback`. `THERAPIST_EMAILS` is comma-separated on cloud-api only; as of this pause `apps/cloud-api/.env` still has no `THERAPIST_EMAILS` line. Data copy/deletion is backlog #24, not Slice 1. Licence verification via government APIs is backlog #23 / 11.8, not Slice 1. API still uses the table-owner pool, so RLS is proven by `rls.test.ts`, not by HTTP. Do not commit `.env` files.

---

## Slice 2: Crisis Response
Status: TODO
Branch: feat/s2-crisis
Issue: —
Depends on: Slice 0

Decisions: B2, B3, B4, B30, B31 · ARCHITECTURE §10.3, §11.1. Must be DONE before any chat ships.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 2.1 | `ai-config` module: versioned system prompt + crisis word list; only the approved live version is served | TODO | `ai-config.test.ts`: unapproved version never live | `modules/ai-config/` |
| 2.2 | `matchCrisisKeywords` (English/Hindi/Hinglish, case- and diacritic-insensitive) | TODO | `crisis-keywords.test.ts` table of synthetic positives/negatives | `modules/crisis/keywords.ts` |
| 2.3 | Risk classifier via `LlmProvider` (separate prompt, JSON) + `decideCrisis` OR logic; classifier timeout falls back to keyword result | TODO | `crisis-decide.test.ts` with fake LLM: hit / miss / timeout | `modules/crisis/` |
| 2.4 | Public `GET /crisis/resources`; `crisis_events` insert | TODO | route test: works with no auth | `http/routes-chat.ts` |
| 2.5 | Mobile crisis sheet mounted in root `_layout`; helplines (14416, 112) bundled so it works offline and signed-out; tap-to-call | TODO | `crisis-store` test; manual on device | `components/crisis-sheet.tsx`, `stores/crisis-store.ts` |
| 2.6 | Copy review: never implies the Therapist watches 24×7 | TODO | guardrail test greps copy | `constants/copy.ts` |

### Handoff
- Last done: —
- Next step: 2.1
- Gotchas: crisis check runs **before** entitlement; never call the chat model on a crisis turn. Therapist crisis push lands in 8.2.

---

## Slice 3: Guest Trial & Companion Chat
Status: TODO
Branch: feat/s3-companion-chat
Issue: —
Depends on: Slice 1, Slice 2

Decisions: B5, B6, B7, B12, B16, B30 · ARCHITECTURE §10.3, §11.1, §11.2.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 3.1 | `entitlement()` pure function (crisis_only / trial / member / expired / blocked_under_13) | TODO | `entitlement.test.ts` | `modules/chat/entitlement.ts` |
| 3.2 | `POST /trial/start`, `/trial/message`: device hash, 900 s server meter, once per device | TODO | `trial.test.ts`: same device resumes; cap → `trial_ended` | `modules/trial/` |
| 3.3 | Guest chat `expires_at` +24 h; purge job; `POST /trial/claim` at signup | TODO | `trial-claim.test.ts`: claim within 24 h; purged after | `modules/trial/`, scheduler |
| 3.4 | Context builder (approved prompt + short Record summary + recent N messages); `POST /chat/message` for Members; meter against 40 h | TODO | `chat.test.ts` with fake LLM: context shape, metering, expired → locked but crisis still works | `modules/chat/` |
| 3.5 | Mobile device hash (UUID in secure store), `trial-store`, `chat-store` | TODO | store tests with mocked `chat-service` | `stores/{trial,chat}-store.ts`, `services/chat-service.ts` |
| 3.6 | Screens: guest chat (24 h notice, timer), trial-ended → signup, member chat; typing indicator, **no ApiLoader** | TODO | manual vs Stitch designs | `(guest)/*`, `(patient)/chat` |

### Handoff
- Last done: —
- Next step: 3.1
- Gotchas: Member chat retention is an open question (ARCHITECTURE §13.1) — decide before 3.4.

---

## Slice 4: Membership & payments
Status: TODO
Branch: feat/s4-membership
Issue: —
Depends on: Slice 1

Decisions: B12–B16 · ARCHITECTURE §10.2.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 4.1 | Membership module: activate (4 Sessions, 144000 chat sec, 1 month), expire, `canRefund`, Session Credits with +30 days | TODO | `membership.test.ts` | `modules/membership/` |
| 4.2 | `PaymentProvider` adapter, `manual_upi` first (operator marks paid) | TODO | fake provider; `payments.test.ts` | `providers/payment-provider.ts` |
| 4.3 | Razorpay order + signed webhook → activate (idempotent) | TODO | signature + replay tests | `http/webhooks.ts` |
| 4.4 | `GET /membership`, `POST /membership/checkout`, `POST /membership/refund` | TODO | route tests incl. refund after a live Session → 409 | `http/routes-membership.ts` |
| 4.5 | Mobile membership screen: plan, pay, balance (Sessions, Credits, chat hours), refund within window; `ApiLoader` on pay/refund | TODO | `membership-store` test | `(patient)/membership` |

### Handoff
- Last done: —
- Next step: 4.1
- Gotchas: amounts in paise (349900). Razorpay requires the homepage with terms/privacy/refund (11.1) — manual UPI unblocks earlier.

---

## Slice 5: Availability & booking
Status: TODO
Branch: feat/s5-booking
Issue: —
Depends on: Slice 4

Decisions: B14, B17–B20 · ARCHITECTURE §11.3.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 5.1 | `generateSlots` pure: IST weekly hours − blocked dates − reserved spans; +1 h…+14 d; soonest first across Therapists | TODO | `slots.test.ts` (edges at +1 h / +14 d) | `modules/booking/slots.ts` |
| 5.2 | `GET/PUT /availability` (Therapist) | TODO | route tests | `http/routes-booking.ts` |
| 5.3 | `POST /bookings`: transactional lock, consume Credit before membership Session, reservation = 60 + leftover + 15, `record_shares` when other Therapist + consent, creates `sessions` row | TODO | `booking.test.ts`: double-book race, no balance → 402 | `modules/booking/` |
| 5.4 | `PATCH /bookings/:id` reschedule/cancel ≥24 h ahead; Therapist cancel → Session Credit | TODO | `reschedule.test.ts` | `modules/booking/` |
| 5.5 | Mobile: Slot list, confirm (share-Record choice), my bookings; Therapist hours editor | TODO | `booking-store`, `availability-store` tests | `(patient)/book`, `(patient)/bookings`, `(therapist)/hours` |

### Handoff
- Last done: —
- Next step: 5.1
- Gotchas: Chat Summary on booking is 7.2; booking push is 8.1 — leave hooks.

---

## Slice 6: Live Sessions
Status: TODO
Branch: feat/s6-live-sessions
Issue: —
Depends on: Slice 5

Decisions: B21–B25 · ARCHITECTURE §10.1. Reuses `RealtimeProvider`, `live-call-service`, `livekit-room`.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 6.1 | Extend the state machine: `paused`, `interrupted`, `closed`, `missed` | TODO | state machine tests | `modules/session/state-machine.ts` |
| 6.2 | `POST /webhooks/livekit` → `session_presence`; `elapsedSeconds` pauses when <2 present | TODO | `drop-clock.test.ts` with scripted events | `modules/session/clock.ts` |
| 6.3 | Buffer expiry via scheduler → Interrupted; `computeLeftover` (<30 s / +10 / +20 / +30 / Credit) applied to next booking or as Credit | TODO | `leftover.test.ts` boundary table | `modules/session/leftover.ts` |
| 6.4 | `/sessions/:id/token` (record only if both consented) and Therapist-only `/end`; port from c1-routes | TODO | Patient End → 403 | `http/routes-session.ts` |
| 6.5 | Mobile live screen: audio/video, Recording label, remaining time, Leave = Drop, rejoin within Buffer, Therapist-only End | TODO | `live-call-store` drop/rejoin tests | `(patient)/session/[id]`, `(therapist)/session/[id]` |
| 6.6 | Android foreground service + permissions so the call survives backgrounding | TODO | manual on device (minimise, lock screen) | `app.config`, `livekit-room.ts` |

### Handoff
- Last done: —
- Next step: 6.1
- Gotchas: Leftover applies whoever dropped; Therapist fee unchanged. Missed-Session policy is open (§13.5).

---

## Slice 7: Summaries & Patient Record
Status: TODO
Branch: feat/s7-summaries-record
Issue: —
Depends on: Slice 3, Slice 6

Decisions: B26–B28 · ARCHITECTURE §11.3, §11.4.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 7.1 | Summary templates (chat, session) + `validateSummary` (fields present, no diagnosis language) | TODO | `summary-validate.test.ts` | `modules/summary/` |
| 7.2 | Chat Summary job on booking (only with share consent) | TODO | job test with fake LLM | `services/llm-worker.ts` |
| 7.3 | Session Summary pipeline: End → STT → summary → store (only if both consented); retries | TODO | extend `stt-worker` / `llm-worker` tests | `services/*-worker.ts` |
| 7.4 | PDF renderer spike + `record` module: rebuild Patient Record PDF (Chat Summary + all Session Summaries, no Notes) → R2, version+1 | TODO | `record.test.ts` with fake renderer/storage | `modules/record/`, `providers/pdf-renderer.ts` |
| 7.5 | `GET /patients`, `GET /patients/:id/record` (signed URL), `PUT /summaries/:id/note` (author only) | TODO | access tests incl. share consent | `http/routes-record.ts` |
| 7.6 | Audio purge 7 days after summary ready | TODO | `purge-audio.test.ts` | scheduler, `providers/storage-provider.ts` |
| 7.7 | Therapist screens: Patients, Record viewer, Summary + Note editor, processing loader | TODO | `record-store` test | `(therapist)/patients/*`, `(therapist)/summary/[id]` |

### Handoff
- Last done: —
- Next step: 7.1 (run the 7.4 renderer spike early if Render free tier is a concern)
- Gotchas: Patients never see summaries.

---

## Slice 8: Notifications
Status: TODO
Branch: feat/s8-notifications
Issue: —
Depends on: Slice 2, Slice 5, Slice 7

Decisions: B4, B12, B32.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 8.1 | `PushProvider` (Expo push) + `POST /push/token`; booking push + badge to Therapist | TODO | fake provider; payload assertions | `providers/push-provider.ts`, `modules/notify/` |
| 8.2 | Crisis push to treating Therapist — payload has **no chat text** | TODO | asserts payload keys | `modules/notify/` |
| 8.3 | Renewal reminder 3 days before `ends_at`; Summary-ready push | TODO | scheduler tests with fake clock | scheduler |
| 8.4 | Mobile token registration + badge handling | TODO | `notify-store` test | `stores/notify-store.ts` |

### Handoff
- Last done: —
- Next step: 8.1

---

## Slice 9: Therapist offline Record cache
Status: TODO
Branch: feat/s9-offline-cache
Issue: —
Depends on: Slice 7

Decisions: B29 · OWASP M9.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 9.1 | AES-GCM key in secure store; encrypt/decrypt PDF bytes into app documents dir only | TODO | `record-cache` test with mocked crypto/fs | `services/record-cache.ts` |
| 9.2 | Cache on open, serve offline, evict on sign-out or revoked access | TODO | store tests | `stores/record-store.ts` |

### Handoff
- Last done: —
- Next step: 9.1

---

## Slice 10: Operator
Status: TODO
Branch: feat/s10-operator
Issue: —
Depends on: Slice 4, Slice 6

Decisions: B11, B15, B31 · PRD stories 51–54.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 10.1 | Operator role + SQL views (payments, bookings, Session statuses, failures) with no clinical columns | TODO | extend RLS tests from 1.4 | `migrations/1xx_operator_views.sql` |
| 10.2 | `GET /operator/overview`; mark manual UPI paid; refunds; Session Credits | TODO | `operator.test.ts` | `http/routes-operator.ts` |
| 10.3 | Draft/publish `ai_config` (publish requires Therapist approval fields) | TODO | publish without approval → 409 | `http/routes-operator.ts` |
| 10.4 | Minimal operator UI (simple web page or Supabase dashboard views — decide) | TODO | manual | TBD |

### Handoff
- Last done: —
- Next step: 10.1

---

## Slice 11: Launch readiness
Status: TODO
Branch: feat/s11-launch
Issue: —
Depends on: Slice 1–10

Decisions: B33, B35 + "Before real Patients" gates (ARCHITECTURE §2).

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| 11.1 | Static homepage: APK download, Terms, Privacy, Refund policy | TODO | manual | Render static site |
| 11.2 | Release APK: R8, `console.log` stripped, signing, version bump | TODO | build succeeds; smoke test on a low-end Android | `app.config`, Gradle |
| 11.3 | OWASP Mobile Top 10 pass (auth, storage, crypto, network, logging) | TODO | checklist in PR | `docs/OWASP_MOBILE_TOP_10.md` |
| 11.4 | Therapist approves prompt + crisis word list; confirms child qualification | TODO | sign-off recorded in `ai_config` | — |
| 11.5 | Provider terms allow mental-health data and exclude training; replace free-tier accounts | TODO | — | Render env |
| 11.6 | End-to-end manual run on a physical Android phone against the Stitch designs | TODO | checklist | — |
| 11.7 | Rename technical IDs to HereForYou before the first real APK: Android package, Expo slug, Gradle project (ARCHITECTURE §14) | TODO | build + install fresh; Maestro `appId` updated | `app.json`, `android/`, `.maestro/smoke.yaml` |
| 11.8 | Verify Therapist licence via government APIs before granting Therapist role; `THERAPIST_EMAILS` stays until then | TODO | licence check rejects unverified sign-in | issue [#23](https://github.com/GourabSanyal/CaseScriptAI/issues/23) |

### Handoff
- Last done: —
- Next step: 11.1 can start any time after S4 (Razorpay needs it).
- Gotchas: Google developer verification reaches India in 2027 — revisit ADR 0004 before then.
