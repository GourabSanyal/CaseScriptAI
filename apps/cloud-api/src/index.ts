import { resolveBootConfig } from './boot-config.js';
import { createPool, requireSupabaseEnv } from './db/supabase.js';
import { createCloudServer } from './http/router.js';
import { realtimeFromEnv } from './providers/realtime-provider.js';
import { createPgConsents } from './modules/consents/pg.js';
import { createPgProfiles } from './modules/profile/pg.js';
import { verifySupabaseJwt, type UserRole } from './services/auth-token.js';
import { IdempotentJobQueue } from './services/job-queue.js';
import { startScheduler } from './services/scheduler.js';

const boot = resolveBootConfig(process.env);
const supabase = requireSupabaseEnv();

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

const pool = await createPool(supabase.databaseUrl);
const queue = new IdempotentJobQueue(pool);
await queue.hydrate();
startScheduler(async () => {
  await queue.flush();
});

const therapistEmails = (process.env.THERAPIST_EMAILS ?? '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const server = createCloudServer({
  queue,
  realtime: realtime ?? undefined,
  profiles: createPgProfiles(pool),
  consents: createPgConsents(pool),
  therapistEmails,
  verifyAccessToken: (token) =>
    verifySupabaseJwt(token, {
      supabaseUrl: supabase.supabaseUrl,
      serviceRoleKey: supabase.serviceRoleKey,
      lookupRole: async (userId) => {
        const row = await pool.query<{ role: UserRole }>(
          'SELECT role FROM profiles WHERE id = $1',
          [userId],
        );
        const role = row.rows[0]?.role;
        return role === 'therapist' || role === 'patient' || role === 'guardian' ? role : null;
      },
    }),
});
server.listen(boot.port, () => {
  console.log(`[cloud-api] listening on :${boot.port} (realtime=${realtime ? 'livekit' : 'off'})`);
});
