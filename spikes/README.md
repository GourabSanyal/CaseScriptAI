# HereForYou — Slice S0 Spikes & Bake-offs

Out-of-app bake-offs that lock vendor choices before product slices start.
Canonical specs: [`CONTEXT.md`](../CONTEXT.md), [`docs/adr/`](../docs/adr/), and GitHub PRD issue 21.

## Tracks

| Track | Folder | Branch | Unlocks |
|---|---|---|---|
| WebRTC + server record | `spikes/webrtc-record/` | `spike/webrtc-record` | **C2** (`S0.W`, `S0.R`) |
| Free-tier STT | `spikes/stt-free-tier/` | `spike/stt-free-tier` | **C4** (`S0.S`) |
| Free-tier LLM (no LangChain) | `spikes/llm-free-tier/` | `spike/llm-free-tier` | **C5** (`S0.L`) |

## Rules

- **No PHI** in any audio fixture, transcript, log, or committed result — use synthetic fixtures only.
- **No secrets** in git — keep API keys in local `.env` files ignored by git.
- Copy [`decision-matrix.template.md`](./decision-matrix.template.md) into each track folder as `decision.md` when recording bake-off results.
- A gated slice (`C2`, `C4`, `C5`) unlocks only after its `decision.md` names one winner and documents reject reasons (`S0.8`).

## Verify layout

```bash
node --test spikes/s0-layout.test.mjs
```
