import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { LiveKitRealtimeProvider } from '../providers/realtime-provider.js';
import { createCloudServer } from '../http/router.js';
import type { AuthClaims } from '../services/auth-token.js';

const verifyAccessToken = (token: string): AuthClaims | null => {
  if (token === 'th') return { sub: 'th_1', role: 'therapist' };
  if (token === 'pt') return { sub: 'pt_1', role: 'patient' };
  return null;
};

function createMockRealtime() {
  let egressSeq = 0;
  const mockFetch = async (url: string | URL | Request) => {
    const href = String(url);
    if (href.endsWith('StartRoomCompositeEgress')) {
      egressSeq += 1;
      return { ok: true, status: 200, json: async () => ({ egress_id: `EG_${egressSeq}` }) };
    }
    return { ok: true, status: 200, json: async () => ({ status: 'EGRESS_COMPLETE' }) };
  };
  return new LiveKitRealtimeProvider({
    url: 'https://example.livekit.cloud',
    apiKey: 'lk_api_key',
    apiSecret: 'lk_api_secret',
    s3: {
      accessKey: 'ak',
      secretKey: 'sk',
      region: 'auto',
      bucket: 'casescript-audio',
      endpoint: 'https://r2.example.com',
    },
    fetchFn: mockFetch as unknown as typeof fetch,
  });
}

describe('C2 realtime token mint, server egress recording, and 10-room smoke', () => {
  it('C2.1 + C2.3 + C2.4: mints LiveKit token, starts egress on therapist join, and finalizes audio key on END', async () => {
    const server = createCloudServer({ verifyAccessToken, realtime: createMockRealtime() });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;
    const thToken = 'th';
    const ptToken = 'pt';

    try {
      const created = await fetch(`${base}/sessions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedPatientId: 'pt_1' }),
      });
      const session = (await created.json()) as { id: string };

      await fetch(`${base}/sessions/${session.id}/join`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ptToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      const thRt = await fetch(`${base}/sessions/${session.id}/realtime-token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}` },
      });
      assert.equal(thRt.status, 200);
      const thData = (await thRt.json()) as { token: string; room: string; url: string };
      assert.equal(thData.room, `room_${session.id}`);
      assert.equal(thData.token.split('.').length, 3);

      const ptRt = await fetch(`${base}/sessions/${session.id}/realtime-token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ptToken}` },
      });
      assert.equal(ptRt.status, 200);

      const endRes = await fetch(`${base}/sessions/${session.id}/end`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}` },
      });
      assert.equal(endRes.status, 200);
      const endData = (await endRes.json()) as { audioObjectKey: string; session: { status: string } };
      assert.equal(endData.audioObjectKey, `recordings/${session.id}.ogg`);
      assert.equal(endData.session.status, 'queued');
    } finally {
      server.close();
    }
  });

  it('C2.8: handles 10 concurrent rooms token mint + egress lifecycle cleanly', async () => {
    const realtime = createMockRealtime();
    const rooms = Array.from({ length: 10 }, (_, idx) => `soak_sess_${idx + 1}`);
    const results = await Promise.all(
      rooms.map(async (sessionId) => {
        const th = realtime.mintRoomToken({ sessionId, userId: 'th', role: 'therapist' });
        const pt = realtime.mintRoomToken({ sessionId, userId: 'pt', role: 'patient' });
        const rec = await realtime.startRecording({ sessionId, objectKey: `recordings/${sessionId}.ogg` });
        const stop = await realtime.stopRecording({ egressId: rec.egressId, objectKey: rec.objectKey });
        return { room: th.room, ptRoom: pt.room, status: stop.status };
      }),
    );
    assert.equal(results.length, 10);
    assert.ok(results.every((r) => r.room === r.ptRoom && r.status === 'EGRESS_COMPLETE'));
  });
});
