import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from '../db/supabase.js';
import { runMigrations } from '../db/migrate.js';
import { createPool } from '../db/supabase.js';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '../db/migrations');
const TABLES = [
  'profiles',
  'consents',
  'trials',
  'chats',
  'chat_messages',
  'crisis_events',
  'memberships',
  'payments',
  'session_credits',
  'availability_rules',
  'blocked_dates',
  'bookings',
  'sessions',
  'session_presence',
  'summaries',
  'therapist_notes',
  'patient_records',
  'record_shares',
  'push_tokens',
  'ai_config',
  'jobs',
];

loadEnvFile();
const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);

describe('S0.3 Supabase schema', () => {
  it('env template lists server Supabase keys and never EXPO_PUBLIC secrets', () => {
    const example = readFileSync(join(here, '../../.env.example'), 'utf8');
    assert.match(example, /^SUPABASE_URL=/m);
    assert.match(example, /^SUPABASE_SERVICE_ROLE_KEY=/m);
    assert.match(example, /^DATABASE_URL=/m);
    assert.doesNotMatch(example, /EXPO_PUBLIC_SUPABASE|EXPO_PUBLIC_DATABASE/);
  });

  it('100_*.sql create every §7.1 table and leave RLS to 110', () => {
    const files = readdirSync(migrationsDir)
      .filter((name) => /^10\d_.+\.sql$/.test(name))
      .sort();
    assert.ok(files.length > 0, 'missing 100_*.sql migrations');
    const sql = files.map((name) => readFileSync(join(migrationsDir, name), 'utf8')).join('\n');
    for (const table of TABLES) {
      assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));
    }
    assert.doesNotMatch(sql, /ENABLE ROW LEVEL SECURITY/i);
  });

  it('supabase env helper requires the three keys and does not log them', () => {
    const src = readFileSync(join(here, '../db/supabase.ts'), 'utf8');
    assert.match(src, /SUPABASE_URL/);
    assert.match(src, /SUPABASE_SERVICE_ROLE_KEY/);
    assert.match(src, /DATABASE_URL/);
    assert.doesNotMatch(src, /console\.(log|info|debug|warn|error)\(/);
  });
});

describe('S0.3 migrations apply on Mumbai Postgres', { skip: !hasDatabaseUrl }, () => {
  it('applies 100_*.sql and is a no-op on the second run', async () => {
    const files = readdirSync(migrationsDir)
      .filter((name) => /^1\d{2}_.+\.sql$/.test(name))
      .sort();
    await runMigrations();
    const second = await runMigrations();
    assert.deepEqual(second, []);

    const pool = await createPool();
    try {
      const applied = await pool.query<{ id: string }>(
        'SELECT id FROM schema_migrations ORDER BY id',
      );
      for (const file of files) {
        assert.ok(
          applied.rows.some((row) => row.id === file),
          `missing migration record: ${file}`,
        );
      }
      const tables = await pool.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name = ANY($1::text[])`,
        [TABLES],
      );
      assert.equal(tables.rowCount, TABLES.length);
    } finally {
      await pool.end();
    }
  });
});
