# HereForYou — Agent Guide

Product name: **HereForYou**. Repo, `apps/CaseScriptAI/` folder, `casescriptai` workspace and Android package ID keep the old name until ARCHITECTURE §14.

India mental-health app: Guest Trial Companion Chat, paid Membership, and licensed Therapist Sessions. Android APK launch. English UI.

## Start here

1. [`CONTEXT.md`](CONTEXT.md) — vocabulary
2. [`docs/adr/`](docs/adr/) — product and architecture decisions
3. GitHub PRD: `gh issue view 21` — features, flows, implementation decisions
4. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — HLD + LLD diagrams, business decisions → implementation
5. [`docs/SLICES.md`](docs/SLICES.md) — build order and current slice (`/resume-slice`); one branch per slice. After a slice finishes: mark it `DONE` here, open a PR into `dev`, then set that slice to `Done` with the PR link in the PRD **Build progress** table. Do not comment progress on the PRD.
6. [`PROJECT_RULES.md`](PROJECT_RULES.md) — TDD, layers, code standards, UI
7. [`docs/OWASP_MOBILE_TOP_10.md`](docs/OWASP_MOBILE_TOP_10.md) — before auth/storage/crypto/network/logging

Any change to app behaviour, data, routes, providers or modules must update the HLD/LLD diagrams in `docs/ARCHITECTURE.md` in the same change.

Canonical product docs beat skills when they conflict.

## Tech stack

- React 19.1, React Native 0.81, Expo 54, Expo Router 6
- Zustand
- Companion Chat and summaries: hosted LLM/STT behind adapters, no LangChain
- Sessions: in-app audio/video
- Do **not** add libraries without explicit need
- Use `yarn workspace` from the repo root

## Commands

```bash
yarn install
yarn workspace casescriptai android
yarn workspace casescriptai lint
yarn workspace casescriptai test
yarn workspace casescriptai web    # UI/dev only
```

## Layers

`apps/CaseScriptAI/src/`: `app/` → `stores/` → `services/`. Screens never call native modules or AI providers directly.

## Security

- No PHI in logs
- Provider secrets stay on the server / env, never `EXPO_PUBLIC_*`
- Patients never see Chat Summary, Session Summary, Therapist Note, or Patient Record
- Crisis Response is never behind login or payment

## Agent skills

Issues and specs: GitHub Issues on `GourabSanyal/CaseScriptAI`. See `docs/agents/issue-tracker.md`.
Domain docs: `CONTEXT.md` + `docs/adr/`. See `docs/agents/domain.md`.
