# S0.5 — Real RN↔RN Quality Check (iOS + Android)

Run once against LiveKit Cloud with two physical phones on separate networks (Wi-Fi + cellular):

| Check | Target | Pass? |
|---|---|---|
| Join latency (therapist + patient) | `< 3s` | |
| Audio clarity (5 min continuous talk) | No robotic clipping / drop | |
| Video toggle off → audio-only fallback | Audio stays live | |
| Mid-call network toggle (15s airplane mode) | Reconnects within 30s | |
| Egress OGG file in object storage after END | Duration ≥ 95% of call, playable | |
