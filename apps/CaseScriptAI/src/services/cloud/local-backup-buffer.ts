export interface BackupChunk {
  index: number;
  uri: string;
  durationSec: number;
}

/** Therapist-only. Never uploads mid-call; purge after session is ready. */
export class LocalBackupBuffer {
  private readonly sessionId: string;
  private chunks: BackupChunk[] = [];
  private purged = false;

  constructor(sessionId: string) {
    this.sessionId = sessionId;
  }

  appendChunk(uri: string, durationSec: number): BackupChunk {
    if (this.purged) throw new Error('backup_buffer_purged');
    const chunk: BackupChunk = { index: this.chunks.length, uri, durationSec };
    this.chunks.push(chunk);
    return chunk;
  }

  getChunks(): readonly BackupChunk[] {
    return this.chunks;
  }

  totalDurationSec(): number {
    return this.chunks.reduce((sum, c) => sum + c.durationSec, 0);
  }

  getSessionId(): string {
    return this.sessionId;
  }

  purge(): number {
    const count = this.chunks.length;
    this.chunks = [];
    this.purged = true;
    return count;
  }

  isPurged(): boolean {
    return this.purged;
  }
}
