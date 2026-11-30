import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import { signAuthToken, verifyAuthToken } from '../services/auth-token.js';
import { InMemorySessionStore } from '../services/session-service.js';
import { createCloudServer } from '../http/c1-routes.js';

const SECRET = 'test-c1-jwt-secret';
const here = dirname(fileURLToPath(import.meta.url));

describe('C1 identities, auth tokens, pairing, and session join', () => {
  it('C1.1 migration defines users roles, care_relationships, sessions, and session_invites', () => {
    const sql = readFileSync(join(here, '../db/migrations/001_c1_auth_sessions.sql'), 'utf8');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS users/);
    assert.match(sql, /role IN \('therapist', 'patient'\)/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS care_relationships/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS sessions/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS session_invites/);
  });

  it('C1.3 signs and verifies HS256 role tokens and rejects tampered/expired tokens', () => {
    const token = signAuthToken({ sub: 'th_1', role: 'therapist' }, SECRET, 60);
    const claims = verifyAuthToken(token, SECRET);
    assert.equal(claims?.sub, 'th_1');
    assert.equal(claims?.role, 'therapist');
    assert.equal(verifyAuthToken(`${token}x`, SECRET), null);
    assert.equal(verifyAuthToken(token, SECRET, Math.floor(Date.now() / 1000) + 120), null);
  });

  it('C1.2 & C1.4 & C1.6: rejects wrong patient, expired/revoked invites, and makes double-join idempotent', () => {
    const store = new InMemorySessionStore();
    const created = store.createSession({
      therapistId: 'th_1',
      role: 'therapist',
      assignedPatientId: 'pt_1',
      inviteTtlMs: 60_000,
      nowMs: 1000,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    assert.equal(store.isPaired('th_1', 'pt_1'), true);

    const wrong = store.joinSession({
      sessionId: created.data.id,
      patientId: 'pt_other',
      role: 'patient',
      inviteCode: created.data.inviteCode,
      nowMs: 2000,
    });
    assert.equal(wrong.ok, false);
    if (!wrong.ok) assert.equal(wrong.code, 'wrong_patient');

    const expired = store.joinSession({
      sessionId: created.data.id,
      patientId: 'pt_1',
      role: 'patient',
      inviteCode: created.data.inviteCode,
      nowMs: 100_000,
    });
    assert.equal(expired.ok, false);
    if (!expired.ok) assert.equal(expired.code, 'invite_expired');

    const firstJoin = store.joinSession({
      sessionId: created.data.id,
      patientId: 'pt_1',
      role: 'patient',
      inviteCode: created.data.inviteCode,
      nowMs: 2000,
    });
    assert.equal(firstJoin.ok, true);
    if (firstJoin.ok) assert.equal(firstJoin.data.idempotent, false);

    const secondJoin = store.joinSession({
      sessionId: created.data.id,
      patientId: 'pt_1',
      role: 'patient',
      inviteCode: created.data.inviteCode,
      nowMs: 3000,
    });
    assert.equal(secondJoin.ok, true);
    if (secondJoin.ok) assert.equal(secondJoin.data.idempotent, true);
  });

  it('C1.4 HTTP integration: create session, revoke invite, join flow', async () => {
    const server = createCloudServer({ jwtSecret: SECRET });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;
    const thToken = signAuthToken({ sub: 'th_1', role: 'therapist' }, SECRET);
    const ptToken = signAuthToken({ sub: 'pt_1', role: 'patient' }, SECRET);

    try {
      const createRes = await fetch(`${base}/sessions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedPatientId: 'pt_1' }),
      });
      assert.equal(createRes.status, 201);
      const session = (await createRes.json()) as { id: string; inviteCode: string };

      const revokeRes = await fetch(`${base}/sessions/${session.id}/invite/revoke`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${thToken}` },
      });
      assert.equal(revokeRes.status, 200);

      const joinRevoked = await fetch(`${base}/sessions/${session.id}/join`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ptToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: session.inviteCode }),
      });
      assert.equal(joinRevoked.status, 410);
    } finally {
      server.close();
    }
  });
});
