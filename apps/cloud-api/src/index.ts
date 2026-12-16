import { resolveBootConfig } from './boot-config.js';
import { createCloudServer } from './http/c1-routes.js';
import { realtimeFromEnv } from './providers/realtime-provider.js';

const port = Number(process.env.PORT ?? 3002);
const boot = resolveBootConfig(process.env);

if (boot.insecureDevLogin) {
  console.warn('WARNING: insecure dev login is enabled in production (UI v0 only — remove before PHI)');
}
if (!process.env.AUTH_JWT_SECRET && process.env.NODE_ENV !== 'production') {
  console.warn('AUTH_JWT_SECRET not set; using an insecure dev-only secret');
}

const realtime = realtimeFromEnv(process.env);
const server = createCloudServer({
  jwtSecret: boot.jwtSecret,
  realtime: realtime ?? undefined,
  devLogin: boot.devLogin,
});
server.listen(port, () => {
  console.log(
    `cloud-api listening on :${port} (realtime=${realtime ? 'livekit' : 'off'}, devLogin=${boot.devLogin})`,
  );
});
