import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const loadOneEnvFile = (envPath: string): void => {
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
};

/** Load package `.env` without logging values. */
export const loadEnvFile = (): void => {
  loadOneEnvFile(path.join(packageRoot, '.env'));
};

export const requireSupabaseEnv = (): {
  supabaseUrl: string;
  serviceRoleKey: string;
  databaseUrl: string;
} => {
  loadEnvFile();
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const databaseUrl = process.env.DATABASE_URL;
  if (!supabaseUrl || !serviceRoleKey || !databaseUrl) {
    throw new Error('SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and DATABASE_URL are required');
  }
  return { supabaseUrl, serviceRoleKey, databaseUrl };
};

export type DbPool = pg.Pool;

/** Service-role Postgres pool. User-scoped JWT client waits for slice 0.4. */
export const createPool = (databaseUrl = requireSupabaseEnv().databaseUrl): DbPool =>
  new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('localhost') ? undefined : { rejectUnauthorized: false },
  });

export { packageRoot };
