# HereForYou

> Repo, folder and workspace are still named `CaseScriptAI` / `casescriptai`; the product name is **HereForYou**.

Mental-health support for India: Guest Trial Companion Chat, paid Membership, and licensed Therapist Sessions. Launch is an Android APK.

## Start here

| Doc | Use for |
|-----|---------|
| [`CONTEXT.md`](CONTEXT.md) | Vocabulary |
| [`docs/adr/`](docs/adr/) | Product and architecture decisions |
| [PRD issue 21](https://github.com/GourabSanyal/CaseScriptAI/issues/21) | Features and flows |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | HLD + LLD diagrams, business decisions → implementation |
| [`docs/SLICES.md`](docs/SLICES.md) | Build order, slice status, handoffs |
| [`PROJECT_RULES.md`](PROJECT_RULES.md) | TDD, layers, code standards, UI |
| [`AGENTS.md`](AGENTS.md) | Agent guide |
| [`docs/OWASP_MOBILE_TOP_10.md`](docs/OWASP_MOBILE_TOP_10.md) | Mobile security |

## Quick start

```bash
yarn install
yarn workspace casescriptai android
yarn workspace casescriptai web       # UI layout only
yarn workspace casescriptai lint
yarn workspace casescriptai test
```

Use a dev client, not Expo Go, for native modules.
