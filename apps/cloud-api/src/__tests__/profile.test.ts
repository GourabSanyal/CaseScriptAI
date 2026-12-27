import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createCloudServer } from '../http/router.js';
import { createMemoryProfiles } from '../modules/profile/memory.js';

async function withServer(
  email: string,
  fn: (base: string) => Promise<void>,
): Promise<void> {
  const profiles = createMemoryProfiles();
  const server = createCloudServer({
    verifyAccessToken: async (token) =>
      token === 'good' ? { sub: 'user_1', role: null, email } : null,
    profiles,
    therapistEmails: ['doc@clinic.com'],
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
  }
}

describe('S1.2 POST /profile', () => {
  it('lets an 18+ Patient create their own profile', async () => {
    await withServer('ada@example.com', async (base) => {
      const res = await fetch(`${base}/profile`, {
        method: 'POST',
        headers: { Authorization: 'Bearer good', 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'patient', ageBand: '18_plus', displayName: 'Ada' }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as { role: string; ageBand: string };
      assert.equal(body.role, 'patient');
      assert.equal(body.ageBand, '18_plus');
    });
  });

  it('rejects Therapist role when the email is not allow-listed', async () => {
    await withServer('stranger@example.com', async (base) => {
      const res = await fetch(`${base}/profile`, {
        method: 'POST',
        headers: { Authorization: 'Bearer good', 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'therapist', displayName: 'Doc' }),
      });
      assert.equal(res.status, 403);
    });
  });

  it('allows Therapist role for an allow-listed email', async () => {
    await withServer('doc@clinic.com', async (base) => {
      const res = await fetch(`${base}/profile`, {
        method: 'POST',
        headers: { Authorization: 'Bearer good', 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'therapist', displayName: 'Doc' }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as { role: string };
      assert.equal(body.role, 'therapist');
    });
  });

  it('keeps the signup role: same role can save again, a different role is refused', async () => {
    await withServer('doc@clinic.com', async (base) => {
      const save = (body: object) =>
        fetch(`${base}/profile`, {
          method: 'POST',
          headers: { Authorization: 'Bearer good', 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      assert.equal((await save({ role: 'patient', ageBand: '18_plus' })).status, 200);
      assert.equal((await save({ role: 'patient', ageBand: '18_plus', displayName: 'Ada' })).status, 200);
      for (const role of ['guardian', 'therapist']) {
        const res = await save({ role, ageBand: '18_plus' });
        assert.equal(res.status, 409);
        assert.deepEqual(await res.json(), { error: 'role_locked' });
      }
    });
  });

  it('rejects a minor profile with no Guardian', async () => {
    await withServer('teen@example.com', async (base) => {
      const res = await fetch(`${base}/profile`, {
        method: 'POST',
        headers: { Authorization: 'Bearer good', 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'patient', ageBand: '13_17' }),
      });
      assert.equal(res.status, 400);
    });
  });
});
