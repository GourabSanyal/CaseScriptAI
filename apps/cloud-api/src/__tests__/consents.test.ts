import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createCloudServer } from '../http/router.js';
import { createMemoryConsents } from '../modules/consents/memory.js';

type ConsentBody = {
  terms: boolean;
  shareChatSummary: boolean;
  recordSessions: boolean;
};

async function withServer(
  role: 'patient' | 'guardian' | 'therapist' | null,
  fn: (base: string) => Promise<void>,
): Promise<void> {
  const server = createCloudServer({
    verifyAccessToken: async (token) =>
      token === 'good' ? { sub: 'user_1', role, email: 'ada@example.com' } : null,
    consents: createMemoryConsents(),
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
  }
}

const put = (base: string, body: Record<string, boolean>) =>
  fetch(`${base}/consents`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer good', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

describe('S1.5 PUT /consents', () => {
  it('keeps each consent independent and persists a recording revoke', async () => {
    await withServer('patient', async (base) => {
      const terms = await put(base, { terms: true });
      assert.equal(terms.status, 200);
      assert.deepEqual(await terms.json(), {
        terms: true,
        shareChatSummary: false,
        recordSessions: false,
      });

      const share = await put(base, { shareChatSummary: true });
      assert.equal(share.status, 200);
      assert.deepEqual(await share.json(), {
        terms: true,
        shareChatSummary: true,
        recordSessions: false,
      });

      const recordOn = await put(base, { recordSessions: true });
      assert.equal(recordOn.status, 200);
      const recordOff = await put(base, { recordSessions: false });
      assert.equal(recordOff.status, 200);
      assert.deepEqual((await recordOff.json()) as ConsentBody, {
        terms: true,
        shareChatSummary: true,
        recordSessions: false,
      });
    });
  });

  it('lets a Guardian set consents and rejects a Therapist', async () => {
    await withServer('guardian', async (base) => {
      const res = await put(base, { terms: true });
      assert.equal(res.status, 200);
    });
    await withServer('therapist', async (base) => {
      const res = await put(base, { terms: true });
      assert.equal(res.status, 403);
    });
  });
});
