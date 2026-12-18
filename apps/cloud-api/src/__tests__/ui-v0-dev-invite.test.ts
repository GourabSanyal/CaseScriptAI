import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { verifyAuthToken, signAuthToken } from '../services/auth-token.js';
import { InMemorySessionStore } from '../services/session-service.js';
import { createCloudServer } from '../http/c1-routes.js';

const SECRET = 'test-ui-v0-jwt-secret';

async function withServer(
  opts: { devLogin: boolean },
  fn: (base: string, store: InMemorySessionStore) => Promise<void>,
): Promise<void> {
  const store = new InMemorySessionStore();
  const server = createCloudServer({ jwtSecret: SECRET, store, devLogin: opts.devLogin });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`, store);
  } finally {
    server.close();
  }
}

describe('UI v0: dev login and invite redeem', () => {
  it('store finds a session by invite code (case-insensitive) and returns null otherwise', () => {
    const store = new InMemorySessionStore();
    const created = store.createSession({ therapistId: 'th_1', role: 'therapist' });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    assert.equal(store.findSessionByInviteCode(created.data.inviteCode.toLowerCase())?.id, created.data.id);
    assert.equal(store.findSessionByInviteCode('NOPE0000'), null);
  });

  it('dev login is hidden (404) when disabled', async () => {
    await withServer({ devLogin: false }, async (base) => {
      const res = await fetch(`${base}/dev/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'therapist', userId: 'th_dev' }),
      });
      assert.equal(res.status, 404);
    });
  });

  it('dev login returns a verifiable token when enabled and rejects bad input', async () => {
    await withServer({ devLogin: true }, async (base) => {
      const ok = await fetch(`${base}/dev/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'patient', userId: 'pt_dev', displayName: 'Test Patient' }),
      });
      assert.equal(ok.status, 200);
      const body = (await ok.json()) as { token: string; role: string; userId: string };
      const claims = verifyAuthToken(body.token, SECRET);
      assert.equal(claims?.sub, 'pt_dev');
      assert.equal(claims?.role, 'patient');
      assert.equal(body.role, 'patient');

      const bad = await fetch(`${base}/dev/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'admin', userId: 'x' }),
      });
      assert.equal(bad.status, 400);

      const badId = await fetch(`${base}/dev/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'therapist', userId: 'has spaces' }),
      });
      assert.equal(badId.status, 400);
    });
  });

  it('patient redeems an invite code and the session goes live; wrong codes and therapists are refused', async () => {
    await withServer({ devLogin: false }, async (base) => {
      const thToken = signAuthToken({ sub: 'th_1', role: 'therapist' }, SECRET);
      const ptToken = signAuthToken({ sub: 'pt_1', role: 'patient' }, SECRET);

      const created = await fetch(`${base}/sessions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const session = (await created.json()) as { id: string; inviteCode: string };

      const therapistRedeem = await fetch(`${base}/invites/redeem`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: session.inviteCode }),
      });
      assert.equal(therapistRedeem.status, 403);

      const unknown = await fetch(`${base}/invites/redeem`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ptToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: 'ZZZZZZZZ' }),
      });
      assert.equal(unknown.status, 404);

      const redeem = await fetch(`${base}/invites/redeem`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ptToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: session.inviteCode.toLowerCase() }),
      });
      assert.equal(redeem.status, 200);
      const joined = (await redeem.json()) as { session: { id: string; status: string; patientId: string } };
      assert.equal(joined.session.id, session.id);
      assert.equal(joined.session.status, 'live');
      assert.equal(joined.session.patientId, 'pt_1');
    });
  });
});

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
