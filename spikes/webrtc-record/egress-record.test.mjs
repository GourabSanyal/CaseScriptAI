import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildEgressStartRequest, runServerRecordSpike } from './egress-record.mjs';

describe('S0.3 LiveKit server-side egress recording spike', () => {
  const s3 = {
    accessKey: 'test-ak',
    secretKey: 'test-sk',
    region: 'auto',
    bucket: 'casescript-spike',
    endpoint: 'https://r2.example.com',
  };

  it('builds audio-only RoomCompositeEgress payload targeting object storage', () => {
    const req = buildEgressStartRequest({
      room: 'room-42',
      objectKey: 'recordings/room-42.ogg',
      s3,
    });
    assert.equal(req.room_name, 'room-42');
    assert.equal(req.audio_only, true);
    assert.equal(req.file_outputs[0].filepath, 'recordings/room-42.ogg');
    assert.equal(req.file_outputs[0].s3.bucket, 'casescript-spike');
  });

  it('starts and stops egress within the < 60s finalize gate', async () => {
    const calls = [];
    const mockFetch = async (url) => {
      calls.push(url);
      if (url.endsWith('StartRoomCompositeEgress')) {
        return { ok: true, status: 200, json: async () => ({ egress_id: 'EG_123' }) };
      }
      return { ok: true, status: 200, json: async () => ({ status: 'EGRESS_COMPLETE' }) };
    };

    const result = await runServerRecordSpike({
      livekitUrl: 'https://example.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret',
      room: 'room-42',
      objectKey: 'recordings/room-42.ogg',
      s3,
      fetchFn: mockFetch,
    });
    assert.equal(calls.length, 2);
    assert.equal(result.egressId, 'EG_123');
    assert.equal(result.status, 'EGRESS_COMPLETE');
    assert.equal(result.passedGate, true);
  });
});
