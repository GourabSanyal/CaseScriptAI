import { createCloudServer } from './http/c1-routes.js';
import { realtimeFromEnv } from './providers/realtime-provider.js';

const port = Number(process.env.PORT ?? 3002);
const isProd = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.AUTH_JWT_SECRET ?? '';

if (!jwtSecret) {
  if (isProd) throw new Error('AUTH_JWT_SECRET is required in production');
  console.warn('AUTH_JWT_SECRET not set; using an insecure dev-only secret');
}

const devLogin = process.env.ENABLE_DEV_LOGIN === 'true';
if (devLogin && isProd) {
  throw new Error('ENABLE_DEV_LOGIN must not be enabled in production');
}

const realtime = realtimeFromEnv(process.env);
const server = createCloudServer({
  jwtSecret: jwtSecret || 'dev-only-secret-change-me',
  realtime: realtime ?? undefined,
  devLogin,
});
server.listen(port, () => {
  console.log(
    `cloud-api listening on :${port} (realtime=${realtime ? 'livekit' : 'off'}, devLogin=${devLogin})`,
  );
});
