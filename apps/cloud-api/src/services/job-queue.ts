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
    return job;
  }
}
