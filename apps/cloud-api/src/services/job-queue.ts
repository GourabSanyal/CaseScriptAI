import type { DbPool } from '../db/supabase.js';

export interface PipelineJob {
  sessionId: string;
  canonicalAudioKey: string;
  attempts: number;
  maxAttempts: number;
  status: 'queued' | 'running' | 'done' | 'failed';
  lastErrorCode: string | null;
}

export class IdempotentJobQueue {
  private readonly jobs = new Map<string, PipelineJob>();
  private pending: Promise<void>[] = [];

  constructor(private readonly pool?: DbPool) {}

  async hydrate(): Promise<void> {
    if (!this.pool) return;
    const rows = await this.pool.query<{
      ref_id: string;
      attempts: number;
      status: PipelineJob['status'];
      payload: { canonicalAudioKey?: string; maxAttempts?: number; lastErrorCode?: string | null };
    }>(`SELECT ref_id, attempts, status, payload FROM jobs WHERE kind = 'stt'`);
    for (const row of rows.rows) {
      this.jobs.set(row.ref_id, {
        sessionId: row.ref_id,
        canonicalAudioKey: row.payload.canonicalAudioKey ?? '',
        attempts: row.attempts,
        maxAttempts: row.payload.maxAttempts ?? 3,
        status: row.status,
        lastErrorCode: row.payload.lastErrorCode ?? null,
      });
    }
  }

  enqueue(sessionId: string, canonicalAudioKey: string, maxAttempts = 3): {
    job: PipelineJob;
    created: boolean;
  } {
    const existing = this.jobs.get(sessionId);
    if (existing) return { job: existing, created: false };
    const job: PipelineJob = {
      sessionId,
      canonicalAudioKey,
      attempts: 0,
      maxAttempts,
      status: 'queued',
      lastErrorCode: null,
    };
    this.jobs.set(sessionId, job);
    this.persist(job);
    return { job, created: true };
  }

  get(sessionId: string): PipelineJob | null {
    return this.jobs.get(sessionId) ?? null;
  }

  async runNext(
    sessionId: string,
    handler: (job: PipelineJob) => Promise<void>,
  ): Promise<PipelineJob | null> {
    const job = this.jobs.get(sessionId);
    if (!job || job.status === 'done') return job ?? null;
    job.status = 'running';
    job.attempts += 1;
    try {
      await handler(job);
      job.status = 'done';
      job.lastErrorCode = null;
    } catch (err) {
      job.lastErrorCode = err instanceof Error ? err.message : 'worker_error';
      job.status = job.attempts >= job.maxAttempts ? 'failed' : 'queued';
    }
    this.persist(job);
    await this.flush();
    return job;
  }

  async flush(): Promise<void> {
    await Promise.all(this.pending);
    this.pending = [];
  }

  private persist(job: PipelineJob): void {
    if (!this.pool) return;
    this.pending.push(
      this.pool.query(
        `INSERT INTO jobs (kind, ref_id, attempts, status, payload)
         VALUES ('stt', $1, $2, $3, $4::jsonb)
         ON CONFLICT (kind, ref_id) DO UPDATE
         SET attempts = EXCLUDED.attempts, status = EXCLUDED.status, payload = EXCLUDED.payload`,
        [
          job.sessionId,
          job.attempts,
          job.status,
          JSON.stringify({
            canonicalAudioKey: job.canonicalAudioKey,
            maxAttempts: job.maxAttempts,
            lastErrorCode: job.lastErrorCode,
          }),
        ],
      ).then(() => undefined),
    );
  }
}
