import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { signAuthToken, verifyAuthToken } from '../services/auth-token.js';
import { InMemorySessionStore } from '../services/session-service.js';
import { IdempotentJobQueue } from '../services/job-queue.js';
import { evaluateCompletenessGate, statusUiLabel } from '../services/session-state-machine.js';
import type { RealtimeProvider } from '../providers/realtime-provider.js';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
}

function bearerToken(req: IncomingMessage): string | null {
  const raw = req.headers.authorization;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  return raw.slice(7).trim();
}

const DEV_LOGIN_TTL_SEC = 8 * 60 * 60;
const USER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

export function createCloudServer(opts: {
  jwtSecret: string;
  store?: InMemorySessionStore;
  realtime?: RealtimeProvider;
  queue?: IdempotentJobQueue;
  /** Dev/test-only identity shortcut. Must stay off in production (no Clerk yet). */
  devLogin?: boolean;
}) {
  const store = opts.store ?? new InMemorySessionStore();
  const queue = opts.queue ?? new IdempotentJobQueue();

  return createServer(async (req, res) => {
    try {
      await handleRequest(req, res);
    } catch (err) {
      // ponytail: uncaught egress/LiveKit used to kill the free Render process → opaque 502s
      const message = err instanceof Error ? err.message : 'internal_error';
      if (!res.headersSent) sendJson(res, 500, { error: message });
    }
  });

  async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://localhost');

    if (method === 'GET' && url.pathname === '/health') {
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && url.pathname === '/dev/login') {
      if (!opts.devLogin) return sendJson(res, 404, { error: 'not_found' });
      const body = await readJson(req);
      const role = body.role;
      const userId = body.userId;
      if ((role !== 'therapist' && role !== 'patient') || typeof userId !== 'string' || !USER_ID_PATTERN.test(userId)) {
        return sendJson(res, 400, { error: 'invalid_login' });
      }
      const displayName =
        typeof body.displayName === 'string' && body.displayName.trim()
          ? body.displayName.trim().slice(0, 64)
          : userId;
      store.upsertUser({ id: userId, role, displayName });
      const token = signAuthToken({ sub: userId, role }, opts.jwtSecret, DEV_LOGIN_TTL_SEC);
      return sendJson(res, 200, { token, role, userId });
    }

    const token = bearerToken(req);
    const claims = token ? verifyAuthToken(token, opts.jwtSecret) : null;
    if (!claims) return sendJson(res, 401, { error: 'unauthorized' });

    if (method === 'POST' && url.pathname === '/invites/redeem') {
      if (claims.role !== 'patient') return sendJson(res, 403, { error: 'forbidden_role' });
      const body = await readJson(req);
      const code = typeof body.inviteCode === 'string' ? body.inviteCode.trim().toUpperCase() : '';
      const found = code ? store.findSessionByInviteCode(code) : null;
      if (!found) return sendJson(res, 404, { error: 'invite_not_found' });
      const result = store.joinSession({
        sessionId: found.id,
        patientId: claims.sub,
        role: claims.role,
        inviteCode: code,
      });
      return result.ok
        ? sendJson(res, 200, result.data)
        : sendJson(res, result.status, { error: result.code });
    }

    if (method === 'POST' && url.pathname === '/sessions') {
      const body = await readJson(req);
      const result = store.createSession({
        therapistId: claims.sub,
        role: claims.role,
        assignedPatientId: typeof body.assignedPatientId === 'string' ? body.assignedPatientId : undefined,
        inviteTtlMs: typeof body.inviteTtlMs === 'number' ? body.inviteTtlMs : undefined,
      });
      return result.ok
        ? sendJson(res, 201, result.data)
        : sendJson(res, result.status, { error: result.code });
    }

    const joinMatch = /^\/sessions\/([^/]+)\/join$/.exec(url.pathname);
    if (method === 'POST' && joinMatch) {
      const body = await readJson(req);
      const result = store.joinSession({
        sessionId: joinMatch[1],
        patientId: claims.sub,
        role: claims.role,
        inviteCode: typeof body.inviteCode === 'string' ? body.inviteCode : '',
      });
      return result.ok
        ? sendJson(res, 200, result.data)
        : sendJson(res, result.status, { error: result.code });
    }

    const revokeMatch = /^\/sessions\/([^/]+)\/invite\/revoke$/.exec(url.pathname);
    if (method === 'POST' && revokeMatch) {
      const result = store.revokeInvite({
        sessionId: revokeMatch[1],
        therapistId: claims.sub,
        role: claims.role,
      });
      return result.ok
        ? sendJson(res, 200, result.data)
        : sendJson(res, result.status, { error: result.code });
    }

    const rtMatch = /^\/sessions\/([^/]+)\/realtime-token$/.exec(url.pathname);
    if (method === 'POST' && rtMatch) {
      if (!opts.realtime) return sendJson(res, 503, { error: 'realtime_unconfigured' });
      const access = store.getSessionForParticipant(rtMatch[1], claims.sub);
      if (!access.ok) return sendJson(res, access.status, { error: access.code });
      const minted = opts.realtime.mintRoomToken({
        sessionId: access.data.id,
        userId: claims.sub,
        role: claims.role,
      });
      if (claims.role === 'therapist' && !access.data.egressId) {
        const objectKey = `recordings/${access.data.id}.ogg`;
        const rec = await opts.realtime.startRecording({ sessionId: access.data.id, objectKey });
        store.attachRecording(access.data.id, rec.egressId, rec.objectKey);
      }
      return sendJson(res, 200, minted);
    }

    const endMatch = /^\/sessions\/([^/]+)\/end$/.exec(url.pathname);
    if (method === 'POST' && endMatch) {
      if (claims.role !== 'therapist') return sendJson(res, 403, { error: 'forbidden_role' });
      const access = store.getSessionForParticipant(endMatch[1], claims.sub);
      if (!access.ok) return sendJson(res, access.status, { error: access.code });
      const body = await readJson(req);
      const objectKey = access.data.audioObjectKey ?? `recordings/${access.data.id}.ogg`;
      if (opts.realtime && access.data.egressId) {
        await opts.realtime.stopRecording({ egressId: access.data.egressId, objectKey });
      }
      const callDurationSec = typeof body.callDurationSec === 'number' ? body.callDurationSec : 60;
      const serverDurationSec =
        typeof body.serverDurationSec === 'number' ? body.serverDurationSec : callDurationSec;
      const hasTherapistBackup = body.hasTherapistBackup === true;

      const gate = evaluateCompletenessGate({
        callDurationSec,
        serverObjectKey: serverDurationSec > 0 ? objectKey : null,
        serverDurationSec,
        hasTherapistBackup,
      });

      if (gate.decision === 'use_server') {
        const finalized = store.markFinalized(access.data.id, gate.canonicalKey);
        queue.enqueue(access.data.id, gate.canonicalKey);
        return sendJson(res, 200, { session: finalized, audioObjectKey: gate.canonicalKey, gate });
      }
      if (gate.decision === 'need_backup') {
        const pending = store.markNeedsBackup(access.data.id);
        return sendJson(res, 202, { session: pending, gate });
      }
      const failed = store.markFailed(access.data.id, gate.reason);
      return sendJson(res, 200, { session: failed, gate });
    }

    const backupMatch = /^\/sessions\/([^/]+)\/backup-upload$/.exec(url.pathname);
    if (method === 'POST' && backupMatch) {
      if (claims.role !== 'therapist') return sendJson(res, 403, { error: 'forbidden_role' });
      const access = store.getSessionForParticipant(backupMatch[1], claims.sub);
      if (!access.ok) return sendJson(res, access.status, { error: access.code });
      if (!access.data.needsBackupUpload) {
        return sendJson(res, 409, { error: 'backup_not_requested' });
      }
      const backupKey = `recordings/${access.data.id}-backup.m4a`;
      const finalized = store.markFinalized(access.data.id, backupKey);
      queue.enqueue(access.data.id, backupKey);
      return sendJson(res, 200, { session: finalized, audioObjectKey: backupKey });
    }

    const statusMatch = /^\/sessions\/([^/]+)\/status$/.exec(url.pathname);
    if (method === 'GET' && statusMatch) {
      const access = store.getSessionForParticipant(statusMatch[1], claims.sub);
      if (!access.ok) return sendJson(res, access.status, { error: access.code });
      return sendJson(res, 200, {
        sessionId: access.data.id,
        status: access.data.status,
        uiLabel: statusUiLabel(access.data.status),
        needsBackupUpload: access.data.needsBackupUpload,
        failureCode: access.data.failureCode,
        job: queue.get(access.data.id),
      });
    }

    return sendJson(res, 404, { error: 'not_found' });
  }
}
