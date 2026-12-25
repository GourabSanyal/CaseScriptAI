import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import {
  canTransition,
  evaluateCompletenessGate,
  statusUiLabel,
} from '../services/session-state-machine.js';
import { IdempotentJobQueue } from '../services/job-queue.js';
import { createCloudServer } from '../http/router.js';
import type { AuthClaims } from '../services/auth-token.js';

const verifyAccessToken = (token: string): AuthClaims | null =>
  token === 'th' ? { sub: 'th_1', role: 'therapist' } : null;

describe('C3 session lifecycle, completeness gate, queue, and status API', () => {
  it('C3.1 enforces session state machine transitions and UI labels', () => {
    assert.equal(canTransition('scheduled', 'live'), true);
    assert.equal(canTransition('live', 'ready'), false);
    assert.equal(canTransition('failed', 'queued'), true);
    assert.equal(statusUiLabel('recording_finalizing'), 'Saving recording…');
    assert.equal(statusUiLabel('stt_running'), 'Generating PDF…');
    assert.equal(statusUiLabel('failed'), 'Needs attention');
  });

  it('C3.3 completeness gate prefers server >=90%, requests backup if short, fails if both missing', () => {
    const ok = evaluateCompletenessGate({
      callDurationSec: 600,
      serverObjectKey: 'recordings/s1.ogg',
      serverDurationSec: 560,
      hasTherapistBackup: true,
    });
    assert.equal(ok.decision, 'use_server');

    const short = evaluateCompletenessGate({
      callDurationSec: 600,
      serverObjectKey: 'recordings/s1.ogg',
      serverDurationSec: 200,
      hasTherapistBackup: true,
    });
    assert.equal(short.decision, 'need_backup');

    const missing = evaluateCompletenessGate({
      callDurationSec: 600,
      serverObjectKey: null,
      serverDurationSec: 0,
      hasTherapistBackup: false,
    });
    assert.deepEqual(missing, { decision: 'failed', reason: 'RECORDING_MISSING' });
  });

  it('C3.5 & C3.8 job queue is idempotent per session and retries up to maxAttempts', async () => {
    const q = new IdempotentJobQueue();
    const first = q.enqueue('s1', 'recordings/s1.ogg', 2);
    const second = q.enqueue('s1', 'recordings/s1.ogg', 2);
    assert.equal(first.created, true);
    assert.equal(second.created, false);

    const fail1 = await q.runNext('s1', async () => {
      throw new Error('rate_limited');
    });
    assert.equal(fail1?.status, 'queued');
    assert.equal(fail1?.attempts, 1);

    const fail2 = await q.runNext('s1', async () => {
      throw new Error('rate_limited');
    });
    assert.equal(fail2?.status, 'failed');
    assert.equal(fail2?.lastErrorCode, 'rate_limited');
  });

  it('C3.2, C3.4, C3.6, C3.7 HTTP flow: backup fallback upload, status poll, and starting next session', async () => {
    const server = createCloudServer({ verifyAccessToken });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;
    const thToken = 'th';

    try {
      const s1Res = await fetch(`${base}/sessions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const s1 = (await s1Res.json()) as { id: string };

      const endShort = await fetch(`${base}/sessions/${s1.id}/end`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ callDurationSec: 600, serverDurationSec: 120, hasTherapistBackup: true }),
      });
      assert.equal(endShort.status, 202);

      const uploadRes = await fetch(`${base}/sessions/${s1.id}/backup-upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}` },
      });
      assert.equal(uploadRes.status, 200);

      const statusRes = await fetch(`${base}/sessions/${s1.id}/status`, {
        headers: { Authorization: `Bearer ${thToken}` },
      });
      assert.equal(statusRes.status, 200);
      const st = (await statusRes.json()) as { status: string; uiLabel: string };
      assert.equal(st.status, 'queued');
      assert.equal(st.uiLabel, 'Generating PDF…');

      const s2Res = await fetch(`${base}/sessions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(s2Res.status, 201);
    } finally {
      server.close();
    }
  });
});
