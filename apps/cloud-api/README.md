# cloud-api

Cloud MVP backend: session join, LiveKit tokens + egress recording, job queue, STT/LLM workers.

## Local

```bash
cp apps/cloud-api/.env.example apps/cloud-api/.env
# fill AUTH_JWT_SECRET (openssl rand -hex 32), optional LiveKit/R2
yarn cloud:dev
yarn cloud:test
```

`GET /health` → `{ "ok": true }` on `http://127.0.0.1:3002`.

Sessions are **in-memory** until a Postgres repository lands. Restart clears them.

## Render (live backend for phone tests)

1. Push the branch that contains this package (`spike/s0-setup`).
2. Create a **new** Web Service (do not reuse the Hacktoberfest API).
   - Blueprint: repo-root [`render.cloud-mvp.yaml`](../../render.cloud-mvp.yaml), **or** manual:
   - Build: `corepack enable && yarn workspaces focus cloud-api`
   - Start: `yarn workspace cloud-api start`
   - Health: `/health`
3. Dashboard env (secrets):

| Key | Notes |
|-----|--------|
| `AUTH_JWT_SECRET` | `openssl rand -hex 32` on your Mac, paste once |
| `ENABLE_DEV_LOGIN` | `true` (UI v0) |
| `ALLOW_INSECURE_DEV_LOGIN` | `true` (required with `NODE_ENV=production`) |
| `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | LiveKit Cloud |
| `RECORDING_S3_*` | Cloudflare R2 (see `.env.example`) |

4. Confirm: `https://<service>.onrender.com/health` → `{"ok":true}`.
5. Phone `.env`: `EXPO_PUBLIC_CLOUD_API_URL=https://<service>.onrender.com` then rebuild the native app (LiveKit needs a dev client, not Expo Go).

Skip `DATABASE_URL` and `GROQ_API_KEY` for join/call UI v0.
