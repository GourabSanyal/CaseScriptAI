# Spike Decision Matrix — `<track-name>`

- **Spike ID:** `<S0.W / S0.R / S0.S / S0.L>`
- **Branch:** `spike/<branch-name>`
- **Unlocks:** `<C2 / C4 / C5>`
- **Date:** `YYYY-MM-DD`
- **Fixture / corpus:** `<synthetic fixture reference — no PHI>`

## Hard gates

Every candidate must pass applicable gates (`PASS / FAIL`):

| Gate | Target | Applies to | Result (`PASS / FAIL`) |
|---|---|---|---|
| Connect latency | p95 `< 3s` over internet | WebRTC (`S0.2`) | |
| End → audio in object storage | `< 60s` + Postgres row written | Record (`S0.3`–`S0.4`) | |
| ~30 min fixture → STT + LLM + Postgres | `< 5 min` on free tier (best effort) | STT / LLM (`S0.6`–`S0.7`) | |
| Adapter / India swap readiness | Swappable via env/interface, no app rewrite | All | |
| No PHI / no secrets committed | Synthetic fixtures only; keys in env | All | |

## Candidates

| Candidate | Free-tier / pricing limits | India / self-host path | Notes |
|---|---|---|---|
| Candidate A | | | |
| Candidate B | | | |
| Candidate C | | | |

## Measured metrics

| Metric | Candidate A | Candidate B | Candidate C |
|---|---|---|---|
| Connect / API latency (p50 / p95) | | | |
| Finalize / end-to-end duration | | | |
| Quality (A/V, WER, or SOAP JSON rubric) | | | |
| Failure / rate-limit behavior | | | |
| Concurrency (~10 rooms or batch) | | | |

## Decision

- **Winner:** `<candidate name>`
- **Adapter port:** `<RealtimeProvider / SttProvider / LlmProvider>`
- **Follow-up constraints for product slice:** `<rate limits, chunking, egress config>`

## Reject reasons

- **Candidate B:** `<why rejected>`
- **Candidate C:** `<why rejected>`
