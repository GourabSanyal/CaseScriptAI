import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createSttProviderFromEnv,
  GroqWhisperSttProvider,
  SttRateLimitError,
  type SttProvider,
} from '../providers/stt-provider.js';
import { chunkAudioBuffer, runSttWorkerJob } from '../workers/stt-worker.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('C4 speech-to-text adapter, chunking, retry, and worker persistence', () => {
  it('C4.3 migration creates transcripts table linked to sessions', () => {
    const sql = readFileSync(join(here, '../db/migrations/002_c4_transcripts.sql'), 'utf8');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS transcripts/);
    assert.match(sql, /REFERENCES sessions\(id\)/);
  });

  it('C4.1 GroqWhisperSttProvider transcribes via env-configured adapter and maps 429 to SttRateLimitError', async () => {
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        text: 'Client reports better sleep.',
        segments: [{ start: 0, end: 4.5, text: 'Client reports better sleep.' }],
      }),
    });
    const stt = createSttProviderFromEnv(
      { STT_PROVIDER: 'groq', GROQ_API_KEY: 'test-key' },
      mockFetch as unknown as typeof fetch,
    );
    const res = await stt.transcribe({
      audio: new Uint8Array([1, 2, 3]),
      filename: 'fixture.ogg',
      mimeType: 'audio/ogg',
    });
    assert.equal(res.text, 'Client reports better sleep.');
    assert.equal(res.segments.length, 1);

    const rateLimited = new GroqWhisperSttProvider({
      apiKey: 'test-key',
      fetchFn: (async () => ({ ok: false, status: 429 })) as unknown as typeof fetch,
    });
    await assert.rejects(
      () => rateLimited.transcribe({ audio: new Uint8Array([1]), filename: 'a.ogg', mimeType: 'audio/ogg' }),
      SttRateLimitError,
    );
  });

  it('C4.2 & C4.4 chunks long audio, offsets timestamps, and persists concatenated transcript', async () => {
    const longAudio = new Uint8Array(25);
    assert.equal(chunkAudioBuffer(longAudio, 10).length, 3);

    let callIdx = 0;
    const mockStt: SttProvider = {
      name: 'mock-stt',
      async transcribe() {
        callIdx += 1;
        return {
          text: `Part ${callIdx}.`,
          segments: [{ startSec: 0, endSec: 10, text: `Part ${callIdx}.` }],
          provider: 'mock-stt',
        };
      },
    };

    const saved: Array<{ sessionId: string; fullText: string; segments: unknown[] }> = [];
    const statuses: string[] = [];
    const res = await runSttWorkerJob(
      { sessionId: 'sess_90m', canonicalAudioKey: 'recordings/sess_90m.ogg' },
      {
        stt: mockStt,
        readObject: async () => longAudio,
        saveTranscript: async (rec) => {
          saved.push(rec);
        },
        onStatus: (_id, st) => statuses.push(st),
        maxChunkBytes: 10,
      },
    );

    assert.equal(res.ok, true);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].fullText, 'Part 1. Part 2. Part 3.');
    if (res.ok) {
      assert.equal(res.segments[2].startSec, 20);
      assert.equal(res.segments[2].endSec, 30);
    }
    assert.deepEqual(statuses, ['stt_running', 'llm_running']);
  });

  it('C4.5 retries on 429 rate limit and marks session failed when retries exhaust', async () => {
    let attempts = 0;
    const alwaysLimited: SttProvider = {
      name: 'mock-stt',
      async transcribe() {
        attempts += 1;
        throw new SttRateLimitError();
      },
    };
    const statuses: Array<{ status: string; reason?: string }> = [];
    const res = await runSttWorkerJob(
      { sessionId: 'sess_429', canonicalAudioKey: 'recordings/sess_429.ogg' },
      {
        stt: alwaysLimited,
        readObject: async () => new Uint8Array([1, 2, 3]),
        saveTranscript: async () => {},
        onStatus: (_id, status, reason) => statuses.push({ status, reason }),
        maxRetries: 2,
        sleepFn: async () => {},
      },
    );
    assert.equal(attempts, 3);
    assert.deepEqual(res, { ok: false, code: 'stt_rate_limited' });
    assert.equal(statuses[statuses.length - 1].status, 'failed');
  });
});
