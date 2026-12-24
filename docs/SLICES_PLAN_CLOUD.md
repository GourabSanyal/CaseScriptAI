# CaseScriptAI — Cloud MVP Slice Plan & Tracker

> Canonical progress tracker for the **cloud** MVP.
>
> **Entry point:** [`ARCHITECTURE_CLOUD.md`](./ARCHITECTURE_CLOUD.md) §0 (document hierarchy). From there, read:
> 1. This file — what to build / status  
> 2. [`PROJECT_RULES.md`](../PROJECT_RULES.md) — DX, TDD steps, code standards (line limits, layers)  
> 3. [`AGENTS_CLOUD.md`](../AGENTS_CLOUD.md) — stack, commands, key files  
> 4. [`OWASP_MOBILE_TOP_10.md`](./OWASP_MOBILE_TOP_10.md) — before auth/storage/crypto/network/logging (keep as-is; do not merge)
>
> On-device offline tracker stays in [`SLICES_PLAN.md`](./SLICES_PLAN.md) — **do not replace** it for cloud work.
> Workflow: update the sub-slice to `IN PROGRESS` (with test plan) **before** work; mark `DONE` (with test + impl file links) only when tests are green — see [`PROJECT_RULES.md`](../PROJECT_RULES.md) §3.
>
> Status legend: `TODO` · `IN PROGRESS` · `DONE` · `PARKED`

---

## Cross-cutting decisions (locked so far — see ARCHITECTURE_CLOUD.md)

- Live **1:1** therapist↔patient call; video optional; audio required; **internet** (not LAN-only).
- React Native for **both** roles; web later.
- Scale: **10 therapists**, ~100 patients each, **1 concurrent call per therapist**, sessions **10–90 min**.
- Note timing: **after END**; UI **"Generating PDF…"** + therapist may start next session.
- Recording: **server-side primary** + **therapist local backup**; canonical audio via **completeness gate** (not quality A/B); backup upload only if server missing/short; purge local after `ready`.
- STUN-only is **insufficient** for server recording — SFU and/or recording bot required (exact vendor via spike).
- STT + LLM: **free-tier APIs** behind adapters for MVP; India / compliance later via **config swap**.
- Storage: **Postgres** (metadata + text) + **object storage** (audio + PDF).
- Fine-tuning: **PARKED**.
- Ops observability: **defer** unified multi-vendor dashboard → API logs + **thin ops admin page** (operator browser UI via API, not raw pgAdmin as product).
- No **LangChain** for MVP.
- Backend language: **TypeScript** monolith first; spikes may use other languages.
- Validation: **hybrid** — `spike/*` bake-offs outside app, then `feat/*` E2E in product.
- On-device archive branch: `mvp_local_AI` (historical); cloud work tracked here.

---

## Parked & gated ledger

> Do **not** unpark until the gate clears. `PARKED` = no product code yet. `GATED` = blocked on spike or decision.

### Gate: `SPIKE_WEBRTC_RECORD` (Slice S0 / C2)

| ID | Item | Status | Complete in | Notes |
|---|---|---|---|---|
| **S0.W** | WebRTC SFU bake-off (internet + server record path) | DONE | **Slice S0** | Winner: LiveKit Cloud (`spikes/webrtc-record/decision.md`). |
| **S0.R** | Server record → object storage redirect | DONE | **Slice S0** | LiveKit `RoomCompositeEgress` audio-only OGG → S3/R2 → Postgres (`spikes/webrtc-record/decision.md`). |
| **C2.SFU** | Product SFU choice locked | DONE | **Slice C2** | LiveKit Cloud behind `RealtimeProvider` (`apps/cloud-api/src/providers/realtime-provider.ts`). |

### Gate: `SPIKE_STT_LLM` (Slice S0 / C4–C5)

| ID | Item | Status | Complete in | Notes |
|---|---|---|---|---|
| **S0.S** | Free-tier STT bake-off (same audio fixtures) | DONE | **Slice S0** | Winner: Groq Whisper `whisper-large-v3-turbo` (`spikes/stt-free-tier/decision.md`). |
| **S0.L** | Free-tier LLM bake-off (structured note accuracy) | DONE | **Slice S0** | Winner: Groq Llama 3.3 70B Versatile, no LangChain (`spikes/llm-free-tier/decision.md`). |
| **C4.STT** | Production adapter wired to winner | DONE | **Slice C4** | Groq Whisper behind `SttProvider` (`apps/cloud-api/src/providers/stt-provider.ts`). |
| **C5.LLM** | Production adapter wired to winner | DONE | **Slice C5** | Groq Llama 3.3 70B behind `LlmProvider` (`apps/cloud-api/src/providers/llm-provider.ts`). |

### Gate: India / compliance (post-MVP hardening)

| ID | Item | Status | Complete in | Notes |
|---|---|---|---|---|
| **IND.1** | Flip storage/realtime/STT/LLM to India endpoints | PARKED | Post-MVP | Must be env/adapter-only. |
| **IND.2** | DPDP / PHI policy + BAA-equivalent providers | PARKED | Post-MVP | Free US APIs not for real PHI. |

### Explicitly out of scope / deferred

| Item | When (if ever) |
|---|---|
| Fine-tuning voice model pipeline | Post-MVP |
| Live draft transcript during call | Post-MVP |
| Audio quality A/B between server vs local | Not planned — completeness gate only |
| Always dual-upload every session | Not planned |
| Full Grafana/LiteLLM mega-dashboard | After thin ops admin proves insufficient |
| Web therapist dashboard | After mobile MVP |
| LangChain / agents | Not planned for MVP |
| K8s / heavy autoscaling | Not needed at 10 concurrent calls |

---

## Diagram → slice map

| Diagram step | Slice | Focus |
|---|---|---|
| (prep) Bake-offs | **S0** | Spikes: WebRTC+record, STT, LLM — outside app |
| USER + Doc | **C1** | Auth, roles, pairing, session create/join |
| WebRTC + Record Engine | **C2** | Internet calls, server record + therapist local backup |
| Audio → backend / queue | **C3** | END, completeness gate, enqueue, status API |
| STT | **C4** | Free-tier STT adapter + transcript persist |
| Text Model | **C5** | Free-tier LLM adapter + structured note validation |
| PDF → doctor | **C6** | PDF generate, notify/status UI, download |
| Postgres + voice/text | **C7** | Schema, retention, admin read models |
| Ops visibility | **C8** | Thin ops admin page + API logs |
| Fine-tuning | **C9** | PARKED |

---

## SLICE S0 — Spikes & Bake-offs *(outside product app)*

> Branch pattern: `spike/webrtc-record`, `spike/stt-free-tier`, `spike/llm-free-tier`. Document winners under `spikes/` (or agreed folder) before unlocking C2/C4/C5.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| S0.1 | Spike repo/folder layout + decision-matrix template (metrics, pass/fail) | DONE | [`spikes/s0-layout.test.mjs`](../spikes/s0-layout.test.mjs) | [`spikes/README.md`](../spikes/README.md), [`spikes/decision-matrix.template.md`](../spikes/decision-matrix.template.md) |
| S0.2 | WebRTC internet call harness (2 clients) — connect/disconnect timings | DONE | [`spikes/webrtc-record/call-harness.test.mjs`](../spikes/webrtc-record/call-harness.test.mjs) | [`spikes/webrtc-record/call-harness.mjs`](../spikes/webrtc-record/call-harness.mjs) |
| S0.3 | Server-side recording path spike (SFU egress or recording bot) | DONE | [`spikes/webrtc-record/egress-record.test.mjs`](../spikes/webrtc-record/egress-record.test.mjs) | [`spikes/webrtc-record/egress-record.mjs`](../spikes/webrtc-record/egress-record.mjs) |
| S0.4 | Record redirect → object storage → write session/job row to Postgres | DONE | [`spikes/webrtc-record/record-to-db.test.mjs`](../spikes/webrtc-record/record-to-db.test.mjs) | [`spikes/webrtc-record/record-to-db.mjs`](../spikes/webrtc-record/record-to-db.mjs) |
| S0.5 | Concurrent load simulation (~10 rooms) + 1 real RN↔RN quality check | DONE | [`spikes/webrtc-record/load-sim.test.mjs`](../spikes/webrtc-record/load-sim.test.mjs) | [`spikes/webrtc-record/load-sim.mjs`](../spikes/webrtc-record/load-sim.mjs), [`spikes/webrtc-record/rn-quality-checklist.md`](../spikes/webrtc-record/rn-quality-checklist.md) |
| S0.6 | STT free-tier bake-off on fixed audio fixtures (WER / qualitative rubric) | DONE | [`spikes/stt-free-tier/stt-bakeoff.test.mjs`](../spikes/stt-free-tier/stt-bakeoff.test.mjs) | [`spikes/stt-free-tier/stt-bakeoff.mjs`](../spikes/stt-free-tier/stt-bakeoff.mjs) |
| S0.7 | LLM free-tier bake-off on fixed transcripts → structured JSON score sheet | DONE | [`spikes/llm-free-tier/llm-bakeoff.test.mjs`](../spikes/llm-free-tier/llm-bakeoff.test.mjs) | [`spikes/llm-free-tier/llm-bakeoff.mjs`](../spikes/llm-free-tier/llm-bakeoff.mjs) |
| S0.8 | Publish spike decision records (winner + reject reasons); unlock gated slices | DONE | [`spikes/s0-decisions.test.mjs`](../spikes/s0-decisions.test.mjs) | [`spikes/webrtc-record/decision.md`](../spikes/webrtc-record/decision.md), [`spikes/stt-free-tier/decision.md`](../spikes/stt-free-tier/decision.md), [`spikes/llm-free-tier/decision.md`](../spikes/llm-free-tier/decision.md) |

**Suggested hard gates (tune in grill):** connect p95 &lt; 3s; End→audio in storage &lt; 60s; fixture ~30 min audio → STT+LLM+Postgres row &lt; 5 min on free tier (best effort).

---

## UI — Serene Clinical restyle *(before remaining cloud slices)*

> Apply the Stitch Serene Clinical system to every live mobile screen. Keep the current cloud MVP flows. Light motion only (`opacity` / `transform`, motion budget). API waits show a loader; Companion Chat does not.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| UI.1 | Restyle live screens to Serene Clinical; shared pill buttons, cards, header; API loaders except chat; lightweight enter motion | DONE | [`theme-tokens.test.ts`](../apps/CaseScriptAI/src/__tests__/constants/theme-tokens.test.ts), [`api-loader.test.ts`](../apps/CaseScriptAI/src/__tests__/utils/api-loader.test.ts), [`ui-design-guardrails.test.ts`](../apps/CaseScriptAI/src/__tests__/ui-design-guardrails.test.ts) | [`theme.ts`](../apps/CaseScriptAI/src/constants/theme.ts), [`gradient-button.tsx`](../apps/CaseScriptAI/src/components/gradient-button.tsx), [`api-loader.tsx`](../apps/CaseScriptAI/src/components/api-loader.tsx), live screens under `src/app/` |

---

## SLICE C1 — Identities, Auth & Session Join *(diagram: USER + Doc)*

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| C1.1 | Postgres `users` + roles (`therapist` \| `patient`) | DONE | [`apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts`](../apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts) | [`apps/cloud-api/src/db/migrations/001_c1_auth_sessions.sql`](../apps/cloud-api/src/db/migrations/001_c1_auth_sessions.sql) |
| C1.2 | Care relationship / pairing model (assigned list and/or invite link) | DONE | [`apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts`](../apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts) | [`apps/cloud-api/src/services/session-service.ts`](../apps/cloud-api/src/services/session-service.ts) |
| C1.3 | Auth tokens (JWT or session); therapist creates session | DONE | [`apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts`](../apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts) | [`apps/cloud-api/src/services/auth-token.ts`](../apps/cloud-api/src/services/auth-token.ts), [`apps/cloud-api/src/http/c1-routes.ts`](../apps/cloud-api/src/http/c1-routes.ts) |
| C1.4 | Patient join (`POST /sessions/:id/join`) + invite expiry / revoke | DONE | [`apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts`](../apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts) | [`apps/cloud-api/src/http/c1-routes.ts`](../apps/cloud-api/src/http/c1-routes.ts) |
| C1.5 | Mobile auth screens (therapist + patient) — stores → services only | IN PROGRESS | [`cloud-session-service.test.ts`](../apps/CaseScriptAI/src/__tests__/services/cloud/cloud-session-service.test.ts), [`cloud-auth-redeem.test.ts`](../apps/CaseScriptAI/src/__tests__/services/cloud/cloud-auth-redeem.test.ts), [`cloud-session-store.test.ts`](../apps/CaseScriptAI/src/__tests__/stores/cloud-session-store.test.ts); UI v0 screens exist (`src/app/cloud/*`), **device test pending** | [`cloud-session-service.ts`](../apps/CaseScriptAI/src/services/cloud/cloud-session-service.ts), [`cloud-auth-service.ts`](../apps/CaseScriptAI/src/services/cloud/cloud-auth-service.ts), [`cloud-session-store.ts`](../apps/CaseScriptAI/src/stores/cloud-session-store.ts) |
| C1.6 | Unit/integration: wrong patient cannot join; double-join idempotent | DONE | [`apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts`](../apps/cloud-api/src/__tests__/c1-auth-sessions.test.ts) | [`apps/cloud-api/src/services/session-service.ts`](../apps/cloud-api/src/services/session-service.ts) |

---

## SLICE C2 — WebRTC + Server Record Engine *(diagram: WebRTC + Record Engine)*

> Gated on **S0.W / S0.R** winner. Resilience: [`ARCHITECTURE_CLOUD.md`](./ARCHITECTURE_CLOUD.md) §7.1.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| C2.1 | `RealtimeProvider` adapter (token mint from API; no secrets in app) | DONE | [`apps/cloud-api/src/__tests__/c2-realtime-record.test.ts`](../apps/cloud-api/src/__tests__/c2-realtime-record.test.ts) | [`apps/cloud-api/src/providers/realtime-provider.ts`](../apps/cloud-api/src/providers/realtime-provider.ts), [`apps/cloud-api/src/http/c1-routes.ts`](../apps/cloud-api/src/http/c1-routes.ts) |
| C2.2 | RN call UI: join/leave, mute, video optional / audio-only fallback | IN PROGRESS | [`live-call-store.test.ts`](../apps/CaseScriptAI/src/__tests__/stores/live-call-store.test.ts) (store logic); LiveKit media wired (`livekit-room.ts`, `use-live-room.ts`), **not yet run on two physical devices** | [`src/app/cloud/call.tsx`](../apps/CaseScriptAI/src/app/cloud/call.tsx), [`livekit-room.ts`](../apps/CaseScriptAI/src/services/cloud/livekit-room.ts), [`live-call-store.ts`](../apps/CaseScriptAI/src/stores/live-call-store.ts) |
| C2.3 | Server record engine integration (SFU record or bot) | DONE | [`apps/cloud-api/src/__tests__/c2-realtime-record.test.ts`](../apps/cloud-api/src/__tests__/c2-realtime-record.test.ts) | [`apps/cloud-api/src/providers/realtime-provider.ts`](../apps/cloud-api/src/providers/realtime-provider.ts) |
| C2.4 | On END: finalize server recording → redirect to object storage (audio key) | DONE | [`apps/cloud-api/src/__tests__/c2-realtime-record.test.ts`](../apps/cloud-api/src/__tests__/c2-realtime-record.test.ts) | [`apps/cloud-api/src/http/c1-routes.ts`](../apps/cloud-api/src/http/c1-routes.ts) |
| C2.5 | Therapist local backup buffer (rolling chunks on device; no mid-call upload by default) | DONE | [`apps/CaseScriptAI/src/__tests__/stores/live-call-store.test.ts`](../apps/CaseScriptAI/src/__tests__/stores/live-call-store.test.ts) | [`apps/CaseScriptAI/src/services/cloud/local-backup-buffer.ts`](../apps/CaseScriptAI/src/services/cloud/local-backup-buffer.ts) |
| C2.6 | Reconnect / mid-call network loss + soft “poor connection” warning | DONE | [`apps/CaseScriptAI/src/__tests__/stores/live-call-store.test.ts`](../apps/CaseScriptAI/src/__tests__/stores/live-call-store.test.ts) | [`apps/CaseScriptAI/src/stores/live-call-store.ts`](../apps/CaseScriptAI/src/stores/live-call-store.ts), [`apps/CaseScriptAI/src/app/cloud/call.tsx`](../apps/CaseScriptAI/src/app/cloud/call.tsx) |
| C2.7 | Purge local backup after session `ready` or after successful server select | DONE | [`apps/CaseScriptAI/src/__tests__/stores/live-call-store.test.ts`](../apps/CaseScriptAI/src/__tests__/stores/live-call-store.test.ts) | [`apps/CaseScriptAI/src/services/cloud/local-backup-buffer.ts`](../apps/CaseScriptAI/src/services/cloud/local-backup-buffer.ts) |
| C2.8 | Soak: 10–90 min call; concurrent ~10 rooms smoke | DONE | [`apps/cloud-api/src/__tests__/c2-realtime-record.test.ts`](../apps/cloud-api/src/__tests__/c2-realtime-record.test.ts) | [`apps/cloud-api/src/providers/realtime-provider.ts`](../apps/cloud-api/src/providers/realtime-provider.ts) |

---

## SLICE C3 — Session Lifecycle, Queue & Status *(diagram: Audio → backend)*

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| C3.1 | Session state machine (`scheduled`→`live`→…→`selecting_audio`→`ready`\|`failed`) | DONE | [`apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts`](../apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts) | [`apps/cloud-api/src/services/session-state-machine.ts`](../apps/cloud-api/src/services/session-state-machine.ts) |
| C3.2 | `POST /sessions/:id/end` → `recording_finalizing` → completeness gate | DONE | [`apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts`](../apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts) | [`apps/cloud-api/src/http/c1-routes.ts`](../apps/cloud-api/src/http/c1-routes.ts) |
| C3.3 | Completeness gate: prefer server if duration ≈ call; else request therapist backup upload | DONE | [`apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts`](../apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts) | [`apps/cloud-api/src/services/session-state-machine.ts`](../apps/cloud-api/src/services/session-state-machine.ts) |
| C3.4 | Therapist backup multipart upload path (only when gate fails server) | DONE | [`apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts`](../apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts) | [`apps/cloud-api/src/http/c1-routes.ts`](../apps/cloud-api/src/http/c1-routes.ts) |
| C3.5 | Job queue + worker skeleton (idempotent enqueue per session on canonical key) | DONE | [`apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts`](../apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts) | [`apps/cloud-api/src/services/job-queue.ts`](../apps/cloud-api/src/services/job-queue.ts) |
| C3.6 | `GET /sessions/:id/status` for therapist "Generating PDF…" / "Saving recording…" UI | DONE | [`apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts`](../apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts) | [`apps/cloud-api/src/http/c1-routes.ts`](../apps/cloud-api/src/http/c1-routes.ts) |
| C3.7 | Therapist may start next session while previous job runs | DONE | [`apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts`](../apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts) | [`apps/cloud-api/src/http/c1-routes.ts`](../apps/cloud-api/src/http/c1-routes.ts) |
| C3.8 | Failure + retry policy; `RECORDING_MISSING` / degraded flags; no PHI in logs | DONE | [`apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts`](../apps/cloud-api/src/__tests__/c3-lifecycle-queue.test.ts) | [`apps/cloud-api/src/services/job-queue.ts`](../apps/cloud-api/src/services/job-queue.ts) |

---

## SLICE C4 — Speech-to-Text *(diagram: STT)*

> Gated on **S0.S** winner. Free tier only for MVP.

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| C4.1 | `SttProvider` port + env-selected free-tier adapter | DONE | [`apps/cloud-api/src/__tests__/c4-stt-worker.test.ts`](../apps/cloud-api/src/__tests__/c4-stt-worker.test.ts) | [`apps/cloud-api/src/providers/stt-provider.ts`](../apps/cloud-api/src/providers/stt-provider.ts) |
| C4.2 | Worker: pull audio from object storage → STT → transcript segments | DONE | [`apps/cloud-api/src/__tests__/c4-stt-worker.test.ts`](../apps/cloud-api/src/__tests__/c4-stt-worker.test.ts) | [`apps/cloud-api/src/workers/stt-worker.ts`](../apps/cloud-api/src/workers/stt-worker.ts) |
| C4.3 | Persist transcript to Postgres (+ optional transcript object backup) | DONE | [`apps/cloud-api/src/__tests__/c4-stt-worker.test.ts`](../apps/cloud-api/src/__tests__/c4-stt-worker.test.ts) | [`apps/cloud-api/src/db/migrations/002_c4_transcripts.sql`](../apps/cloud-api/src/db/migrations/002_c4_transcripts.sql) |
| C4.4 | Long audio strategy (chunk / concatenate) for 90 min sessions | DONE | [`apps/cloud-api/src/__tests__/c4-stt-worker.test.ts`](../apps/cloud-api/src/__tests__/c4-stt-worker.test.ts) | [`apps/cloud-api/src/workers/stt-worker.ts`](../apps/cloud-api/src/workers/stt-worker.ts) |
| C4.5 | Retry/backoff on rate limit; mark session `failed` after policy | DONE | [`apps/cloud-api/src/__tests__/c4-stt-worker.test.ts`](../apps/cloud-api/src/__tests__/c4-stt-worker.test.ts) | [`apps/cloud-api/src/workers/stt-worker.ts`](../apps/cloud-api/src/workers/stt-worker.ts) |
| C4.6 | Unit tests with mocked provider; fixture integration on spike corpus | DONE | [`apps/cloud-api/src/__tests__/c4-stt-worker.test.ts`](../apps/cloud-api/src/__tests__/c4-stt-worker.test.ts) | [`apps/cloud-api/src/providers/stt-provider.ts`](../apps/cloud-api/src/providers/stt-provider.ts), [`apps/cloud-api/src/workers/stt-worker.ts`](../apps/cloud-api/src/workers/stt-worker.ts) |

---

## SLICE C5 — Text Model / Structured Note *(diagram: Text Model)*

> Gated on **S0.L** winner. Free tier only for MVP. **No LangChain.**

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| C5.1 | `LlmProvider` port + env-selected free-tier adapter | DONE | [`apps/cloud-api/src/__tests__/c5-llm-worker.test.ts`](../apps/cloud-api/src/__tests__/c5-llm-worker.test.ts) | [`apps/cloud-api/src/providers/llm-provider.ts`](../apps/cloud-api/src/providers/llm-provider.ts) |
| C5.2 | Prompt + JSON schema for structured clinical note (reuse/adapt on-device SOAP ideas) | DONE | [`apps/cloud-api/src/__tests__/c5-llm-worker.test.ts`](../apps/cloud-api/src/__tests__/c5-llm-worker.test.ts) | [`apps/cloud-api/src/services/soap-prompt.ts`](../apps/cloud-api/src/services/soap-prompt.ts) |
| C5.3 | `validateStructuredNote` before persist/display | DONE | [`apps/cloud-api/src/__tests__/c5-llm-worker.test.ts`](../apps/cloud-api/src/__tests__/c5-llm-worker.test.ts) | [`apps/cloud-api/src/services/validate-structured-note.ts`](../apps/cloud-api/src/services/validate-structured-note.ts) |
| C5.4 | Long-transcript strategy (map-reduce / sectioned summarize → final note) | DONE | [`apps/cloud-api/src/__tests__/c5-llm-worker.test.ts`](../apps/cloud-api/src/__tests__/c5-llm-worker.test.ts) | [`apps/cloud-api/src/workers/llm-worker.ts`](../apps/cloud-api/src/workers/llm-worker.ts) |
| C5.5 | Persist SOAP/structured JSON to Postgres | DONE | [`apps/cloud-api/src/__tests__/c5-llm-worker.test.ts`](../apps/cloud-api/src/__tests__/c5-llm-worker.test.ts) | [`apps/cloud-api/src/db/migrations/003_c5_notes.sql`](../apps/cloud-api/src/db/migrations/003_c5_notes.sql) |
| C5.6 | Unit tests: invalid JSON retry; empty sections; hallucination guards | DONE | [`apps/cloud-api/src/__tests__/c5-llm-worker.test.ts`](../apps/cloud-api/src/__tests__/c5-llm-worker.test.ts) | [`apps/cloud-api/src/services/validate-structured-note.ts`](../apps/cloud-api/src/services/validate-structured-note.ts), [`apps/cloud-api/src/workers/llm-worker.ts`](../apps/cloud-api/src/workers/llm-worker.ts) |

---

## SLICE C6 — PDF & Return to Doctor *(diagram: PDF)*

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| C6.1 | Server PDF generator from structured note | TODO | | |
| C6.2 | Store PDF in object storage; save key on session | TODO | | |
| C6.3 | Therapist UI: generating state → ready → open/share PDF | TODO | | |
| C6.4 | Notification channel (in-app poll first; push optional) | TODO | | |
| C6.5 | Idempotent PDF regenerate on failure | TODO | | |
| C6.6 | Tests: large note pagination; status transitions; download authz | TODO | | |

---

## SLICE C7 — Postgres & Object Storage *(diagram: Postgres + save text/voice)*

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| C7.1 | Schema: users, relationships, sessions, jobs, transcripts, notes, artifacts | TODO | | |
| C7.2 | Object storage adapter (`StorageProvider`) — audio + PDF keys only in DB | TODO | | |
| C7.3 | Indexes: therapist session list, status, created_at | TODO | | |
| C7.4 | Retention policy stub (delete/export hooks; no fine-tune pipeline) | TODO | | |
| C7.5 | Region/endpoint env wiring (US free → India later = config change) | TODO | | |
| C7.6 | Migration tests + backup/restore smoke for MVP | TODO | | |

---

## SLICE C8 — Ops Admin & Logging *(deferred dashboard)*

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| C8.1 | Structured API/worker logs **without PHI** | TODO | | |
| C8.2 | Thin ops admin page (browser): list sessions, job status, last error | TODO | | |
| C8.3 | Operator auth (basic auth / magic link) — not patient/therapist product role | TODO | | |
| C8.4 | Optional later: provider usage proxy UI (LiteLLM etc.) — PARKED until needed | PARKED | | |

---

## SLICE C9 — Fine-tuning Voice Model *(diagram: Fine Tuning)*

| Sub | Description | Status | Tests | Impl |
|---|---|---|---|---|
| C9.1 | Training-data export job | PARKED | | Deferred — store audio+text only in C7 |
| C9.2 | Voice model fine-tune pipeline | PARKED | | Out of MVP |

---

## Suggested branch map

| Branch | Purpose |
|---|---|
| `spike/webrtc-record` | S0.2–S0.5 |
| `spike/stt-free-tier` | S0.6 |
| `spike/llm-free-tier` | S0.7 |
| `feat/cloud-auth-sessions` | C1 |
| `feat/cloud-webrtc-record` | C2 |
| `feat/cloud-pipeline-queue` | C3 |
| `feat/cloud-stt` | C4 |
| `feat/cloud-llm-note` | C5 |
| `feat/cloud-pdf` | C6 |
| `feat/cloud-storage` | C7 (may start earlier for C1 schema) |
| `feat/cloud-ops-admin` | C8 |
| `mvp_local_AI` | On-device archive — do not mix cloud slices here |

---

## Definition of Done (every sub-slice)

1. Test plan written when status → `IN PROGRESS` (TDD steps: [`PROJECT_RULES.md`](../PROJECT_RULES.md) §3).
2. Unit and/or integration tests green; links in **Tests** / **Impl** columns (test location habits: [`PROJECT_RULES.md`](../PROJECT_RULES.md) §9).
3. Code standards followed ([`PROJECT_RULES.md`](../PROJECT_RULES.md) §6 — e.g. kebab-case, ~115–150 lines).
4. No PHI in logs.
5. Provider URLs/keys only via env/adapters.
6. [`ARCHITECTURE_CLOUD.md`](./ARCHITECTURE_CLOUD.md) updated if flow/invariants changed.
7. Security-touching mobile work checked against [`OWASP_MOBILE_TOP_10.md`](./OWASP_MOBILE_TOP_10.md).
