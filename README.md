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

## Run it locally

Three parts run on your computer: Supabase (login and database, with or without Docker), our API (`apps/cloud-api`), and the Android app (`apps/CaseScriptAI`). No hosted account is needed except a free Google OAuth client for sign-in.

The app is still being built. [`docs/SLICES.md`](docs/SLICES.md) shows which features work today.

**Just want to see the screens?** Do step 1, then run `yarn workspace casescriptai web`. The web version is for layout only; sign-in needs the full setup.

### What you need

- Node 20 (see `.nvmrc`)
- [Supabase CLI](https://supabase.com/docs/guides/local-development): `brew install supabase/tap/supabase` on macOS
- Docker Desktop or OrbStack, only if you choose the Docker option in step 3
- JDK 17 and Android Studio with the Android SDK, with `ANDROID_HOME` set and `adb` on your `PATH`
- An Android phone with USB debugging on, or an Android emulator

### 1. Get the code

```bash
git clone https://github.com/GourabSanyal/CaseScriptAI.git
cd CaseScriptAI
git checkout dev
corepack enable
yarn install
```

### 2. Create a Google sign-in client

In the [Google Cloud console](https://console.cloud.google.com/auth/clients), create an OAuth client of type **Web application**. Add this under **Authorized redirect URIs**:

```text
http://127.0.0.1:54321/auth/v1/callback
```

Keep the client ID and secret for the next step. If your Google app is in testing mode, add your own email as a test user.

### 3. Start Supabase

Keep the Supabase folder outside this repo so its settings and secrets are never committed:

```bash
mkdir ~/hereforyou-supabase
cd ~/hereforyou-supabase
supabase init
```

Create `~/hereforyou-supabase/.env`:

```bash
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
```

In `~/hereforyou-supabase/supabase/config.jsonc`, find these keys inside `"auth"` and edit them. Do not add a second `"auth"` block.

```jsonc
"additional_redirect_urls": ["hereforyou://auth/callback"],

"external": {
  "google": {
    "enabled": true,
    "client_id": "env(GOOGLE_CLIENT_ID)",
    "secret": "env(GOOGLE_CLIENT_SECRET)"
  }
}
```

Now choose **one** way to start it. Both use the same ports, so the rest of the guide is the same, but each keeps its own data.

**Option A: without Docker.** Smaller download. Works on Apple silicon Macs and on Linux. Supabase calls this mode experimental, so its commands may change.

In the same `config.jsonc`, add this line inside the existing `"experimental"` block:

```jsonc
"stack": { "enabled": true },
```

Then start only the parts this app uses:

```bash
supabase start --runtime native --exclude realtime,storage,functions,studio,mail,analytics
```

**Option B: with Docker.** Works on macOS, Windows and Linux, and includes a web page for browsing the database at <http://127.0.0.1:54323>. The first run downloads several large images. Start Docker, then:

```bash
supabase start
```

With either option, this prints the URL and keys you need in step 4:

```bash
supabase status
```

### 4. Fill in the two `.env` files

From the repo root. `-n` keeps any `.env` you already have; if you have one, back it up outside the repo and then edit it.

```bash
cp -n apps/cloud-api/.env.example apps/cloud-api/.env
cp -n apps/CaseScriptAI/.env.example apps/CaseScriptAI/.env
```

`apps/cloud-api/.env`:

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:54322/postgres
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SERVICE_ROLE_KEY=<secret key from supabase status>
THERAPIST_EMAILS=<Google email to test as a Therapist>
RECORDING_S3_REGION=
```

- `DATABASE_URL` must say `localhost`, not `127.0.0.1`. The API turns SSL off only for `localhost`, and local Supabase has no SSL.
- Leave every `LIVEKIT_*` and `RECORDING_S3_*` value empty. The example file sets `RECORDING_S3_REGION=auto`, so clear it, or the API will not start. Calls stay off without these values.

`apps/CaseScriptAI/.env`:

```bash
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable key from supabase status>
EXPO_PUBLIC_CLOUD_API_URL=http://127.0.0.1:3002
```

Never put the secret key in an `EXPO_PUBLIC_*` value. Those are built into the app, where anyone can read them.

### 5. Create the tables and start the API

```bash
yarn workspace cloud-api migrate
yarn cloud:dev
```

Leave it running. In another terminal, `curl http://127.0.0.1:3002/health` should print `{"ok":true}`.

### 6. Run the app on your phone

Connect the phone by USB, or start the emulator, then:

```bash
adb devices                       # should list your phone as "device"
adb reverse tcp:54321 tcp:54321   # Supabase
adb reverse tcp:3002 tcp:3002     # API
adb reverse tcp:8081 tcp:8081     # Metro, the app's dev server
yarn workspace casescriptai android
```

`adb reverse` lets the phone reach your computer at `127.0.0.1`. Run those lines again whenever you reconnect the phone. The first build is slow. This installs a development build; Expo Go does not work because the app uses native modules.

### Check your changes

```bash
yarn cloud:test
yarn cloud:typecheck
yarn workspace casescriptai test
yarn workspace casescriptai typecheck
yarn workspace casescriptai lint
```

`yarn cloud:test` writes test rows to the database in `DATABASE_URL`, so never point it at a real one.

### Stop

Press `Ctrl+C` in the API and app terminals. Then, in `~/hereforyou-supabase`, run `supabase stop`. Your local data is kept for next time. To start again, use the same `supabase start` command you chose in step 3.

### If something goes wrong

| Problem | Fix |
|---|---|
| `adb devices` is empty | `adb kill-server && adb start-server`, then reconnect the phone |
| `The server does not support SSL connections` | Use `localhost` in `DATABASE_URL` |
| `LiveKit/R2 env incomplete` when the API starts | Clear `RECORDING_S3_REGION` in `apps/cloud-api/.env` |
| Welcome buttons stay disabled | The app cannot reach the API. Check that `yarn cloud:dev` is running, then run the `adb reverse` lines again |
| Google shows `redirect_uri_mismatch` | The redirect URI in Google must match step 2 exactly |
| Google sign-in does not return to the app | Check `additional_redirect_urls` in step 3, then run `supabase stop` and start it again |
| Changes to the app `.env` are ignored | Stop Metro and run `yarn workspace casescriptai start -c` |

## Contributing

1. Read [`CONTEXT.md`](CONTEXT.md) and [`PROJECT_RULES.md`](PROJECT_RULES.md), and check [`docs/SLICES.md`](docs/SLICES.md) for what is in progress.
2. Create a branch from `dev`.
3. Write the test first, then the code. If you change app behaviour, data or routes, update [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) too.
4. Run every command in **Check your changes**.
5. Open a pull request into `dev`.

Never commit `.env` files, and never put real patient information in code, tests, logs or issues.
