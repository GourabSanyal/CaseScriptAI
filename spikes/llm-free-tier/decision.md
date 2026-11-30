# Spike Decision Matrix — `llm-free-tier`

- **Spike ID:** `S0.L`
- **Branch:** `spike/s0-setup`
- **Unlocks:** `C5` (`C5.LLM`)
- **Date:** `2026-11-30`
- **Fixture / corpus:** Synthetic therapy transcript fixture (no PHI)

## Hard gates

| Gate | Target | Applies to | Result (`PASS / FAIL`) |
|---|---|---|---|
| ~30 min fixture → STT + LLM + Postgres | `< 5 min` on free tier (best effort) | LLM (`S0.7`) | PASS |
| Adapter / India swap readiness | Swappable via `LlmProvider` env config; no LangChain | All | PASS |
| No PHI / no secrets committed | Synthetic fixtures only; keys in env | All | PASS |

## Candidates

| Candidate | Free-tier / pricing limits | India / self-host path | Notes |
|---|---|---|---|
| Groq Llama 3.3 70B Versatile | Free tier RPM/TPM | Open-weights self-host or India API | Fast JSON mode; proven in `hacktoberfest-api` |
| Gemini 2.5 Flash (free tier) | Free tier RPM/RPD | Google Cloud Mumbai (paid) | Good context window; stricter free-tier quota |

## Measured metrics

| Metric | Groq Llama 3.3 70B | Gemini 2.5 Flash |
|---|---|---|
| Connect / API latency (p50 / p95) | Fast JSON output | Moderate |
| Finalize / end-to-end duration | `< 5 min` budget PASS | `< 5 min` budget PASS |
| Quality (A/V, WER, or SOAP JSON rubric) | 100% SOAP schema pass | Good |
| Failure / rate-limit behavior | Retry on invalid JSON / 429 | Quota-limited |
| Concurrency (~10 rooms or batch) | Queue-serialized worker | Queue-serialized worker |

## Decision

- **Winner:** `Groq Llama 3.3 70B Versatile` (direct HTTP adapter, no LangChain)
- **Adapter port:** `LlmProvider`
- **Follow-up constraints for product slice:** Validate SOAP JSON via `validateStructuredNote` before persist; use map-reduce chunking for 90-min transcripts in C5.4; swap to India-hosted endpoint before real PHI.

## Reject reasons

- **Gemini 2.5 Flash (free tier):** Tighter daily quota and adds a second provider account; Groq unifies STT + LLM free-tier ops for MVP while staying behind independent `SttProvider` / `LlmProvider` ports.
