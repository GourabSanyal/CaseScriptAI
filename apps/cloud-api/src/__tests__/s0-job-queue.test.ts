import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadEnvFile, createPool } from '../db/supabase.js';
import { runMigrations } from '../db/migrate.js';
import { IdempotentJobQueue } from '../services/job-queue.js';
import { runSchedulerTick } from '../services/scheduler.js';

loadEnvFile();
const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);

describe('S0.5 persisted job queue', { skip: !hasDatabaseUrl }, () => {
  it('reloads a queued job after a new queue instance (resume-after-restart)', async () => {
    await runMigrations();
    const pool = await createPool();
    const ref = `s0-5-${Date.now()}`;
    try {
      const first = new IdempotentJobQueue(pool);
      await first.hydrate();
      first.enqueue(ref, `recordings/${ref}.ogg`);
      await first.flush();

      const second = new IdempotentJobQueue(pool);
      await second.hydrate();
      const job = second.get(ref);
      assert.equal(job?.sessionId, ref);
      assert.equal(job?.status, 'queued');
      assert.equal(job?.canonicalAudioKey, `recordings/${ref}.ogg`);
    } finally {
      await pool.query('DELETE FROM jobs WHERE ref_id = $1', [ref]);
      await pool.end();
    }
  });
});

describe('S0.5 scheduler', () => {
  it('tick runs the provided handler once', async () => {
    let n = 0;
    await runSchedulerTick(async () => {
      n += 1;
    });
    assert.equal(n, 1);
  });
});
