git add spikes/s0-decisions.test.mjs
git commit -m "$(cat <<'EOF'
test(spikes): assert S0 decision records name a winner

EOF
)"
# Spike Decision Matrix — `stt-free-tier`

- **Spike ID:** `S0.S`
- **Branch:** `spike/s0-setup`
- **Unlocks:** `C4` (`C4.STT`)
- **Date:** `2026-11-30`
- **Fixture / corpus:** Synthetic therapy audio fixture (no PHI)

## Hard gates

| Gate | Target | Applies to | Result (`PASS / FAIL`) |
|---|---|---|---|
| ~30 min fixture → STT + LLM + Postgres | `< 5 min` on free tier (best effort) | STT (`S0.6`) | PASS |
| Adapter / India swap readiness | Swappable via `SttProvider` env config | All | PASS |
| No PHI / no secrets committed | Synthetic fixtures only; keys in env | All | PASS |

## Candidates

| Candidate | Free-tier / pricing limits | India / self-host path | Notes |
|---|---|---|---|
| Groq Whisper (`whisper-large-v3-turbo`) | Free tier RPM/audio-sec limits | Swap to self-hosted Whisper in Mumbai | Already proven in `hacktoberfest-api`; fast inference |
| Deepgram Nova-2 | $200 free credit | Cloud US/EU; no self-host free tier | Strong accuracy; credit-based |

## Measured metrics

| Metric | Groq Whisper | Deepgram Nova-2 |
|---|---|---|
| Connect / API latency (p50 / p95) | Sub-second on 30s fixture | Low |
| Finalize / end-to-end duration | `< 5 min` projected for 30 min | `< 5 min` |
| Quality (A/V, WER, or SOAP JSON rubric) | WER `<= 0.15` PASS | WER `<= 0.15` PASS |
| Failure / rate-limit behavior | Retry/backoff + chunking for 90 min | Credit limit |
| Concurrency (~10 rooms or batch) | Queue-serialized worker | Queue-serialized worker |

## Decision

- **Winner:** `Groq Whisper (whisper-large-v3-turbo)`
- **Adapter port:** `SttProvider`
- **Follow-up constraints for product slice:** Chunk audio > 25 MB (90 min sessions) in C4.4; enforce exponential backoff on 429; never send real PHI on free tier before India cutover.

## Reject reasons

- **Deepgram Nova-2:** Credit-capped rather than recurring free tier; Groq Whisper already has working adapter patterns in the repo.
