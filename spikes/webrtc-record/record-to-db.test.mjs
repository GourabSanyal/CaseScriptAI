import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { persistRecordedSession } from './record-to-db.mjs';

describe('S0.4 record redirect to object storage and Postgres row', () => {
  it('verifies object metadata and inserts a queued session row within gate', async () => {
    const queries = [];
    const result = await persistRecordedSession({
      sessionId: 'sess-001',
      objectKey: 'recordings/sess-001.ogg',
      headObjectFn: async () => ({ exists: true, sizeBytes: 1_250_000, durationSec: 600 }),
      queryFn: async (sql, params) => {
        queries.push({ sql, params });
        return { session_id: params[0], audio_object_key: params[1], status: params[4] };
      },
    });
    assert.equal(queries.length, 1);
    assert.equal(result.sessionId, 'sess-001');
    assert.equal(result.objectKey, 'recordings/sess-001.ogg');
    assert.equal(result.status, 'queued');
    assert.equal(result.passedGate, true);
  });

  it('rejects when object is missing or zero bytes', async () => {
    await assert.rejects(
      () =>
        persistRecordedSession({
          sessionId: 'sess-missing',
          objectKey: 'recordings/missing.ogg',
          headObjectFn: async () => ({ exists: false, sizeBytes: 0, durationSec: 0 }),
          queryFn: async () => ({}),
        }),
      /Object missing or empty/,
    );
  });
});
