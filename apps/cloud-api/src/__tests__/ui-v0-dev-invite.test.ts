import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('UI v0: LiveKit egress token and env wiring', () => {
  it('egress Twirp calls use a roomRecord grant, not a room-join grant', async () => {
    const { LiveKitRealtimeProvider } = await import('../providers/realtime-provider.js');
    const calls: { url: string; auth: string }[] = [];
    const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), auth: String((init?.headers as Record<string, string>).Authorization) });
      return new Response(JSON.stringify({ egress_id: 'EG_1' }), { status: 200 });
    }) as typeof fetch;
    const provider = new LiveKitRealtimeProvider({
      url: 'https://lk.example',
      apiKey: 'APIkey',
      apiSecret: 'secret-secret-secret',
      s3: { accessKey: 'a', secretKey: 'b', region: 'auto', bucket: 'bkt', endpoint: 'https://r2.example' },
      fetchFn,
    });

    const started = await provider.startRecording({ sessionId: 'sess_1', objectKey: 'recordings/sess_1.ogg' });
    assert.equal(started.egressId, 'EG_1');
    const token = calls[0].auth.replace('Bearer ', '');
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    assert.deepEqual(payload.video, { roomRecord: true });
    assert.equal(payload.iss, 'APIkey');
    assert.match(calls[0].url, /StartRoomCompositeEgress$/);
  });

  it('egress Twirp rewrites wss:// LIVEKIT_URL to https://', async () => {
    const { LiveKitRealtimeProvider } = await import('../providers/realtime-provider.js');
    const calls: string[] = [];
    const fetchFn = (async (url: string | URL | Request) => {
      calls.push(String(url));
      return new Response(JSON.stringify({ egress_id: 'EG_wss' }), { status: 200 });
    }) as typeof fetch;
    const provider = new LiveKitRealtimeProvider({
      url: 'wss://lk.example',
      apiKey: 'APIkey',
      apiSecret: 'secret-secret-secret',
      s3: { accessKey: 'a', secretKey: 'b', region: 'auto', bucket: 'bkt', endpoint: 'https://r2.example' },
      fetchFn,
    });
    await provider.startRecording({ sessionId: 'sess_1', objectKey: 'recordings/sess_1.ogg' });
    assert.match(calls[0], /^https:\/\/lk\.example\/twirp\//);
    assert.equal(provider.mintRoomToken({ sessionId: 'sess_1', userId: 'u1', role: 'therapist' }).url, 'wss://lk.example');
  });

  it('realtimeFromEnv returns null when unconfigured and throws when partially configured', async () => {
    const { realtimeFromEnv } = await import('../providers/realtime-provider.js');
    assert.equal(realtimeFromEnv({}), null);
    assert.throws(() => realtimeFromEnv({ LIVEKIT_URL: 'https://lk.example' }), /LIVEKIT_API_KEY/);
    const ok = realtimeFromEnv({
      LIVEKIT_URL: 'https://lk.example',
      LIVEKIT_API_KEY: 'APIkey',
      LIVEKIT_API_SECRET: 'secret-secret-secret',
      RECORDING_S3_ACCESS_KEY: 'a',
      RECORDING_S3_SECRET_KEY: 'b',
      RECORDING_S3_REGION: 'auto',
      RECORDING_S3_BUCKET: 'bkt',
      RECORDING_S3_ENDPOINT: 'https://r2.example',
    });
    assert.ok(ok);
  });
});
