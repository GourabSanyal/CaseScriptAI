import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import { InMemorySessionStore } from '../services/session-service.js';
import { createCloudServer } from '../http/router.js';
import type { AuthClaims } from '../services/auth-token.js';

const here = dirname(fileURLToPath(import.meta.url));

const verifyAccessToken = (token: string): AuthClaims | null => {
  if (token === 'th') return { sub: 'th_1', role: 'therapist' };
  if (token === 'pt') return { sub: 'pt_1', role: 'patient' };
  return null;
};

describe('C1 identities, auth tokens, pairing, and session join', () => {
  it('C1.1 migration defines users roles, care_relationships, sessions, and session_invites', () => {
    const sql = readFileSync(join(here, '../db/migrations/001_c1_auth_sessions.sql'), 'utf8');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS users/);
    assert.match(sql, /role IN \('therapist', 'patient'\)/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS care_relationships/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS sessions/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS session_invites/);
  });

  it('C1.2 & C1.6: rejects wrong patient and makes double-join idempotent', () => {
    const store = new InMemorySessionStore();
    const created = store.createSession({
      therapistId: 'th_1',
      role: 'therapist',
      assignedPatientId: 'pt_1',
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(store.isPaired('th_1', 'pt_1'), true);

    const wrong = store.joinSession({
      sessionId: created.data.id,
      patientId: 'pt_other',
      role: 'patient',
    });
    assert.equal(wrong.ok, false);
    if (!wrong.ok) assert.equal(wrong.code, 'wrong_patient');

    const firstJoin = store.joinSession({
      sessionId: created.data.id,
      patientId: 'pt_1',
      role: 'patient',
    });
    assert.equal(firstJoin.ok, true);
    if (firstJoin.ok) assert.equal(firstJoin.data.idempotent, false);

    const secondJoin = store.joinSession({
      sessionId: created.data.id,
      patientId: 'pt_1',
      role: 'patient',
    });
    assert.equal(secondJoin.ok, true);
    if (secondJoin.ok) assert.equal(secondJoin.data.idempotent, true);
  });

  it('C1.4 HTTP integration: create session and patient join', async () => {
    const server = createCloudServer({ verifyAccessToken });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;

    try {
      const createRes = await fetch(`${base}/sessions`, {
        method: 'POST',
        headers: { Authorization: 'Bearer th', 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedPatientId: 'pt_1' }),
      });
      assert.equal(createRes.status, 201);
      const session = (await createRes.json()) as { id: string };

      const joinRes = await fetch(`${base}/sessions/${session.id}/join`, {
        method: 'POST',
        headers: { Authorization: 'Bearer pt', 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(joinRes.status, 200);
    } finally {
      server.close();
    }
  });
});
