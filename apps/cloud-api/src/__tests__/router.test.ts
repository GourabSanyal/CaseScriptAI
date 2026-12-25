import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createCloudServer } from '../http/router.js';
import { verifySupabaseJwt } from '../services/auth-token.js';

async function withServer(
  fn: (base: string) => Promise<void>,
): Promise<void> {
  const server = createCloudServer({
    verifyAccessToken: async (token) =>
      token === 'good' ? { sub: 'user_1', role: 'therapist' } : null,
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
  }
}

describe('S0.4 HTTP router', () => {
  it('GET /health is 200 without a JWT', async () => {
    await withServer(async (base) => {
      const res = await fetch(`${base}/health`);
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { ok: true });
    });
  });

  it('rejects a protected route without a JWT', async () => {
    await withServer(async (base) => {
      const res = await fetch(`${base}/sessions`, { method: 'POST' });
      assert.equal(res.status, 401);
    });
  });

  it('returns 404 for an unknown path when the JWT is valid', async () => {
    await withServer(async (base) => {
      const res = await fetch(`${base}/no-such-route`, {
        headers: { Authorization: 'Bearer good' },
      });
      assert.equal(res.status, 404);
    });
  });

  it('does not expose /dev/login or invite routes', async () => {
    await withServer(async (base) => {
      const login = await fetch(`${base}/dev/login`, {
        method: 'POST',
        headers: { Authorization: 'Bearer good' },
      });
      const redeem = await fetch(`${base}/invites/redeem`, {
        method: 'POST',
        headers: { Authorization: 'Bearer good' },
      });
      assert.equal(login.status, 404);
      assert.equal(redeem.status, 404);
    });
  });

  it('verifySupabaseJwt accepts a live user and rejects 401', async () => {
    const ok = await verifySupabaseJwt('user-jwt', {
      supabaseUrl: 'https://example.supabase.co',
      serviceRoleKey: 'service-key',
      fetchFn: (async () =>
        new Response(JSON.stringify({ id: 'user_1' }), { status: 200 })) as typeof fetch,
    });
    assert.equal(ok?.sub, 'user_1');

    const bad = await verifySupabaseJwt('bad', {
      supabaseUrl: 'https://example.supabase.co',
      serviceRoleKey: 'service-key',
      fetchFn: (async () => new Response('no', { status: 401 })) as typeof fetch,
    });
    assert.equal(bad, null);
  });
});
