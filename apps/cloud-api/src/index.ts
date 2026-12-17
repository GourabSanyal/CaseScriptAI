import { resolveBootConfig } from './boot-config.js';
import { createCloudServer } from './http/c1-routes.js';
import { realtimeFromEnv } from './providers/realtime-provider.js';

const port = Number(process.env.PORT ?? 3002);
const boot = resolveBootConfig(process.env);

if (boot.insecureDevLogin) {
  console.warn(
    '[cloud-api] WARNING: insecure dev login enabled in production (UI v0 only — remove before PHI)',
  );
}
if (!process.env.AUTH_JWT_SECRET && process.env.NODE_ENV !== 'production') {
  console.warn('[cloud-api] AUTH_JWT_SECRET not set; using an insecure dev-only secret');
}

let realtime;
try {
  realtime = realtimeFromEnv(process.env);
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(
    `[cloud-api] FATAL: LiveKit/R2 env incomplete — ${message}. Set all LIVEKIT_* and RECORDING_S3_* or leave them all unset.`,
  );
  throw err;
}

if (!realtime) {
  console.warn(
    '[cloud-api] LiveKit/R2 unset — POST /sessions/:id/realtime-token will return 503 until configured',
  );
}

const server = createCloudServer({
  jwtSecret: boot.jwtSecret,
  realtime: realtime ?? undefined,
  devLogin: boot.devLogin,
});
server.listen(port, () => {
  console.log(
    `[cloud-api] listening on :${port} (realtime=${realtime ? 'livekit' : 'off'}, devLogin=${boot.devLogin})`,
  );
});
