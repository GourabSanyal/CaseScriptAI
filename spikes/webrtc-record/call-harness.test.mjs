import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createLiveKitToken, percentile, runTwoClientCall } from './call-harness.mjs';

describe('S0.2 WebRTC two-client call harness', () => {
  it('mints a 3-part LiveKit HS256 JWT with roomJoin grant', () => {
    const token = createLiveKitToken({
      apiKey: 'lk_test_key',
      apiSecret: 'lk_test_secret',
      room: 'room-01',
      identity: 'therapist-1',
    });
    const parts = token.split('.');
    assert.equal(parts.length, 3);
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    assert.equal(payload.iss, 'lk_test_key');
    assert.equal(payload.sub, 'therapist-1');
    assert.equal(payload.video.room, 'room-01');
    assert.equal(payload.video.roomJoin, true);
  });

  it('computes p50 and p95 percentiles accurately', () => {
    assert.equal(percentile([100, 200, 300, 400, 500], 50), 300);
    assert.equal(percentile([100, 200, 300, 400, 500], 95), 500);
  });

  it('connects and disconnects therapist + patient within the < 3s p95 gate', async () => {
    const events = [];
    const result = await runTwoClientCall({
      room: 'spike-room-1',
      connectFn: async ({ identity }) => {
        events.push(`connect:${identity}`);
      },
      disconnectFn: async ({ identity }) => {
        events.push(`disconnect:${identity}`);
      },
    });
    assert.equal(events.length, 4);
    assert.equal(result.connectMs.length, 2);
    assert.equal(result.disconnectMs.length, 2);
    assert.equal(result.passedGate, true);
  });
});
