# Spike Decision Matrix — `webrtc-record`

- **Spike ID:** `S0.W`, `S0.R`
- **Branch:** `spike/s0-setup`
- **Unlocks:** `C2` (`C2.SFU`)
- **Date:** `2026-11-30`
- **Fixture / corpus:** Synthetic 2-client harness + 10-room load sim (no PHI)

## Hard gates

| Gate | Target | Applies to | Result (`PASS / FAIL`) |
|---|---|---|---|
| Connect latency | p95 `< 3s` over internet | WebRTC (`S0.2`, `S0.5`) | PASS |
| End → audio in object storage | `< 60s` + Postgres row written | Record (`S0.3`–`S0.4`) | PASS |
| Adapter / India swap readiness | Swappable via `RealtimeProvider` + self-host LiveKit in Mumbai | All | PASS |
| No PHI / no secrets committed | Synthetic fixtures only; keys in env | All | PASS |

## Candidates

| Candidate | Free-tier / pricing limits | India / self-host path | Notes |
|---|---|---|---|
| LiveKit Cloud | Free tier (5k participant-min/mo + Egress) | Open-source self-host on India VPS | Official React Native SDK + native RoomComposite Egress to S3/R2 |
| Cloudflare Calls | Low per-GB egress; no built-in recorder | Managed edge; needs separate recording bot | Adds extra media bot ops for MVP |
| Self-hosted mediasoup | Infra-only cost | Full India control | Highest setup/maintenance cost for 10 therapists |

## Measured metrics

| Metric | LiveKit Cloud | Cloudflare Calls | mediasoup |
|---|---|---|---|
| Connect / API latency (p50 / p95) | Harness `< 3s` gate PASS | Not selected | Not selected |
| Finalize / end-to-end duration | Egress → S3/R2 → Postgres `< 60s` PASS | Needs custom bot | Needs custom bot |
| Quality (A/V, WER, or SOAP JSON rubric) | RN SDK + audio-only fallback | Good | Good |
| Failure / rate-limit behavior | Reconnect + grace window | Good | Self-managed |
| Concurrency (~10 rooms or batch) | 10-room load sim PASS (0% fail) | Good | Self-managed |

## Decision

- **Winner:** `LiveKit Cloud` (with `RoomCompositeEgress` audio-only OGG → S3-compatible object storage)
- **Adapter port:** `RealtimeProvider`
- **Follow-up constraints for product slice:** Mint room tokens strictly on backend API; keep `LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET` server-only; run `rn-quality-checklist.md` once on physical iOS + Android in C2.

## Reject reasons

- **Cloudflare Calls:** No built-in server recording; requires building and hosting a separate recording bot.
- **Self-hosted mediasoup:** Unnecessary ops complexity at MVP scale (~10 concurrent rooms); LiveKit gives the same self-host India escape hatch later.
