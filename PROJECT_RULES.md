# HereForYou — Project Rules

> Canonical DX doc (TDD, layers, line limits, code quality, security habits).
> Current product: Companion Chat + Membership + Therapist Sessions.
> Start: [`CONTEXT.md`](CONTEXT.md) → [`docs/adr/`](docs/adr/) → PRD `gh issue view 21` → [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) → [`docs/SLICES.md`](docs/SLICES.md) → **this file** → [`AGENTS.md`](AGENTS.md).
> Security: [`docs/OWASP_MOBILE_TOP_10.md`](docs/OWASP_MOBILE_TOP_10.md).

The on-device note-taker (`poc.tsx`, `(app)/*`, ExecuTorch) was removed in S0.2. Do not restore it.

---

## 1. Document hierarchy

| Priority | Document | Use for |
|----------|----------|---------|
| 1 | `CONTEXT.md` | Vocabulary and product language |
| 2 | `docs/adr/` | Locked product and architecture decisions |
| 3 | GitHub PRD issue 21 | Features, user/Therapist flows, implementation decisions |
| 4 | `docs/ARCHITECTURE.md` | HLD + LLD diagrams, decision ledger, data model, API, state machines |
| 5 | `docs/SLICES.md` | Slices, sub-slices, status, test plans, handoffs |
| 6 | **This file** | How to work: scope, TDD, layers, line limits, security, UI |
| 7 | `AGENTS.md` | Stack, commands, key file index |
| 8 | `docs/OWASP_MOBILE_TOP_10.md` | Mobile Top 10 checklist (**keep file as-is**) |
| 9 | `.cursor/rules/*.mdc` | File-scoped conventions (TS, UI, navigation) |

**Change control:** Product or architecture change → update the PRD / ADR / `CONTEXT.md` before code. **Any change to app behaviour, data, routes, providers or modules → update the HLD/LLD diagrams and tables in `docs/ARCHITECTURE.md` in the same commit** (see its §0) and tick the sub-slice in `docs/SLICES.md`. DX change → update this file.

---

## 2. MVP scope

### In scope

- Guest Trial Companion Chat, age gate, Google signup, separate consents, Guardian flow
- Membership ₹3,499: four Sessions + up to 40 hours Companion Chat
- Booking soonest-first Slots in India time; live Sessions; Therapist-only summaries and Patient Record
- Crisis Response with Tele-MANAS 14416 and 112, never behind login or payment
- Android APK distribution

### Out of scope

- Voice Companion Chat, RAG, fine-tuning
- iPhone, Play Store, App Store
- Patients viewing summaries
- Patient data copy/deletion requests (backlog #24)
- Companion Chat for under-13s
- LangChain / agent graphs
- New npm dependencies without explicit need

---

## 3. Slice workflow (TDD)

1. Set status to **IN PROGRESS** with a test plan
2. Write test skeleton + core cases
3. Implement against the PRD and ADRs
4. All tests green → **DONE** with test file + impl file links

**Never** mark `DONE` with red or missing tests. Bugfixes require an updated/added test first.

**Engineering practices:**

1. Each slice is developed on a different branch: `feat/sN-<slug>` off `dev`. Sub-slice tracking stays in `docs/SLICES.md`.
2. After a slice finishes, do these steps in order:
   1. Mark the slice `DONE` in `docs/SLICES.md`.
   2. Open a PR from that slice branch into `dev`.
   3. Update the collapsed **Build progress** table on PRD issue 21: set that slice to `Done` and put the PR link in the PR cell.
3. Do not comment slice progress on the PRD. The table is the overall view. The PR holds what shipped.
4. While a slice is underway, the PRD table may still say `Not started`. After the PR is open, the PRD row and `docs/SLICES.md` must match before the next slice starts. If they differ then, stop and fix both. `docs/SLICES.md` is the source of truth.

---

## 4. Architecture layers

**Mobile** (`apps/CaseScriptAI/src/`):

```
src/app/          Screens & routes only (Expo Router)
src/stores/       Zustand — UI state, orchestration triggers
src/hooks/        Reusable logic; calls services
src/services/     Business logic — no React, no UI
src/types/        Shared TypeScript types
src/constants/    Theme, config
src/utils/        Pure helpers
```

**Rules (mobile):**

- UI → Stores → Services → Foundation (`Result<T>`, state machines)
- Services never import from `app/` or `components/`
- Screens never call native modules or vendor STT/LLM APIs directly
- Every fallible service returns `Result<T>` — no throw-as-control-flow at call sites

**Backend:** thin HTTP handlers → domain services → provider adapters. No LangChain. No PHI in logs.

---

## 5. Non-negotiable invariants

1. Companion Chat is support between Sessions, never therapy or crisis care
2. Crisis Response shows helplines immediately and never sits behind login or payment
3. Patients never see Chat Summary, Session Summary, Therapist Note, or Patient Record
4. Only the Therapist can End a Session; any other departure is a Drop
5. Screens never call STT/LLM vendors — only backend + adapters
6. No LangChain
7. No PHI in production logs
8. Operator cannot read chats, summaries, or notes

---

## 6. Code standards

| Topic | Rule |
|-------|------|
| Files | `kebab-case.ts`; aim 115–150 lines; split above 150 |
| Imports | `@/` alias only; order: React/RN → external → `@/` → `import type` |
| Components | `function` declarations |
| Hooks / services | Arrow functions; hooks return objects |
| Errors | `Result<T>` + `AppErrorCode` in services |
| UI | `ThemedText`, `ThemedView`, `useTheme()` — no hardcoded colors |
| Navigation | Expo Router only |
| AI output | Validate summaries before display or store |
| i18n | English-only; no i18n library yet |
| Prompts | Server-side only; adapters only — no LangChain |

Detail: `.cursor/rules/typescript-standards.mdc`, `react-native-ui.mdc`, `navigation.mdc`.

---

## 7. UI & design

- Design system: `apps/CaseScriptAI/assets/ui_design/stitch_casescriptai_therapist_assistant/serene_clinical_interface/DESIGN.md`
- Font: **DM Sans**
- Palette: warm off-white `#fcf9f5`, sage primary `#3a6750`
- Tokens live in `apps/CaseScriptAI/src/constants/theme.ts`
- Shapes: pill buttons, 16px card radius, tonal layers, no heavy shadows
- API waits may show a loader; Companion Chat does not

---

## 8. Security & privacy

- Never log chats, summaries, notes, or audio paths
- No secrets in `EXPO_PUBLIC_*`
- OWASP Mobile Top 10: [`docs/OWASP_MOBILE_TOP_10.md`](docs/OWASP_MOBILE_TOP_10.md) (**keep as-is**)

---

## 9. Testing

| What | How |
|------|-----|
| Unit / integration | Required before `DONE` |
| Test location (mobile) | `apps/CaseScriptAI/src/__tests__/`, mirroring production tree |
| Backend | Drive through HTTP API with fake adapters |
| Screens | Manual check on a physical Android phone |

---

## 10. Monorepo & commands

```bash
yarn install
yarn workspace casescriptai android
yarn workspace casescriptai web           # UI dev only
yarn workspace casescriptai lint
yarn workspace casescriptai test
```

- Use `yarn workspace` exclusively
- App path: `apps/CaseScriptAI/`

---

## 11. Skills & scoped rules

| Task | Location |
|------|----------|
| Vocabulary | `CONTEXT.md` |
| Decisions | `docs/adr/` |
| Features / flows | GitHub PRD issue 21 |
| HLD / LLD / decisions → code | `docs/ARCHITECTURE.md` |
| What to build next | `docs/SLICES.md` |
| DX / line limits / layers | **This file** |
| Agent index | `AGENTS.md` |
| Mobile security (OWASP) | `docs/OWASP_MOBILE_TOP_10.md` |
| Screens | `.cursor/rules/navigation.mdc` |
| UI / theming | `.cursor/rules/react-native-ui.mdc` |
| TS standards | `.cursor/rules/typescript-standards.mdc` |

---

## 12. When blocked

- **Undocumented pattern** → update the PRD or ADR first, then `docs/ARCHITECTURE.md`
- **Scope creep** → check §2 out-of-scope list
- **Need DX detail** → this file (§3 TDD, §6 code standards)
