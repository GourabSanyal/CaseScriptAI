import type { IncomingMessage, ServerResponse } from 'node:http';
import type { RealtimeProvider } from '../providers/realtime-provider.js';
import type { AuthClaims } from '../services/auth-token.js';
import type { IdempotentJobQueue } from '../services/job-queue.js';
import type { InMemorySessionStore } from '../services/session-service.js';
import { evaluateCompletenessGate, statusUiLabel } from '../services/session-state-machine.js';
import { readJson, sendJson } from './http-util.js';

type SessionDeps = { store: InMemorySessionStore; queue: IdempotentJobQueue; realtime?: RealtimeProvider };

export async function handleSessionRoute(
  req: IncomingMessage, res: ServerResponse, url: URL, claims: AuthClaims, deps: SessionDeps,
): Promise<boolean> {
  const method = req.method ?? 'GET';
  if (!claims.role) {
    sendJson(res, 403, { error: 'forbidden_role' });
    return true;
  }
  const role = claims.role;

  if (method === 'POST' && url.pathname === '/sessions') {
    const body = await readJson(req);
    const result = deps.store.createSession({
      therapistId: claims.sub,
      role,
      assignedPatientId: typeof body.assignedPatientId === 'string' ? body.assignedPatientId : undefined,
    });
    sendJson(res, result.ok ? 201 : result.status, result.ok ? result.data : { error: result.code });
    return true;
  }

  const joinMatch = /^\/sessions\/([^/]+)\/join$/.exec(url.pathname);
  if (method === 'POST' && joinMatch) {
    const result = deps.store.joinSession({
      sessionId: joinMatch[1],
      patientId: claims.sub,
      role,
    });
    sendJson(res, result.ok ? 200 : result.status, result.ok ? result.data : { error: result.code });
    return true;
  }

  const rtMatch = /^\/sessions\/([^/]+)\/realtime-token$/.exec(url.pathname);
  if (method === 'POST' && rtMatch) {
    if (!deps.realtime) {
      sendJson(res, 503, { error: 'realtime_unconfigured' });
      return true;
    }
    const access = deps.store.getSessionForParticipant(rtMatch[1], claims.sub);
    if (!access.ok) {
      sendJson(res, access.status, { error: access.code });
      return true;
    }
    const minted = deps.realtime.mintRoomToken({
      sessionId: access.data.id,
      userId: claims.sub,
      role,
    });
    if (role === 'therapist' && !access.data.egressId) {
      const objectKey = `recordings/${access.data.id}.ogg`;
      const rec = await deps.realtime.startRecording({ sessionId: access.data.id, objectKey });
      deps.store.attachRecording(access.data.id, rec.egressId, rec.objectKey);
    }
    sendJson(res, 200, minted);
    return true;
  }

  const endMatch = /^\/sessions\/([^/]+)\/end$/.exec(url.pathname);
  if (method === 'POST' && endMatch) {
    if (role !== 'therapist') {
      sendJson(res, 403, { error: 'forbidden_role' });
      return true;
    }
    const access = deps.store.getSessionForParticipant(endMatch[1], claims.sub);
    if (!access.ok) {
      sendJson(res, access.status, { error: access.code });
      return true;
    }
    const body = await readJson(req);
    const objectKey = access.data.audioObjectKey ?? `recordings/${access.data.id}.ogg`;
    if (deps.realtime && access.data.egressId) {
      await deps.realtime.stopRecording({ egressId: access.data.egressId, objectKey });
    }
    const callDurationSec = typeof body.callDurationSec === 'number' ? body.callDurationSec : 60;
    const serverDurationSec =
      typeof body.serverDurationSec === 'number' ? body.serverDurationSec : callDurationSec;
    const gate = evaluateCompletenessGate({
      callDurationSec,
      serverObjectKey: serverDurationSec > 0 ? objectKey : null,
      serverDurationSec,
      hasTherapistBackup: body.hasTherapistBackup === true,
    });
    if (gate.decision === 'use_server') {
      const finalized = deps.store.markFinalized(access.data.id, gate.canonicalKey);
      deps.queue.enqueue(access.data.id, gate.canonicalKey);
      sendJson(res, 200, { session: finalized, audioObjectKey: gate.canonicalKey, gate });
      return true;
    }
    if (gate.decision === 'need_backup') {
      sendJson(res, 202, { session: deps.store.markNeedsBackup(access.data.id), gate });
      return true;
    }
    sendJson(res, 200, { session: deps.store.markFailed(access.data.id, gate.reason), gate });
    return true;
  }

  const backupMatch = /^\/sessions\/([^/]+)\/backup-upload$/.exec(url.pathname);
  if (method === 'POST' && backupMatch) {
    if (role !== 'therapist') {
      sendJson(res, 403, { error: 'forbidden_role' });
      return true;
    }
    const access = deps.store.getSessionForParticipant(backupMatch[1], claims.sub);
    if (!access.ok) {
      sendJson(res, access.status, { error: access.code });
      return true;
    }
    if (!access.data.needsBackupUpload) {
      sendJson(res, 409, { error: 'backup_not_requested' });
      return true;
    }
    const backupKey = `recordings/${access.data.id}-backup.m4a`;
    const finalized = deps.store.markFinalized(access.data.id, backupKey);
    deps.queue.enqueue(access.data.id, backupKey);
    sendJson(res, 200, { session: finalized, audioObjectKey: backupKey });
    return true;
  }

  const statusMatch = /^\/sessions\/([^/]+)\/status$/.exec(url.pathname);
  if (method === 'GET' && statusMatch) {
    const access = deps.store.getSessionForParticipant(statusMatch[1], claims.sub);
    if (!access.ok) {
      sendJson(res, access.status, { error: access.code });
      return true;
    }
    sendJson(res, 200, {
      sessionId: access.data.id,
      status: access.data.status,
      uiLabel: statusUiLabel(access.data.status),
      needsBackupUpload: access.data.needsBackupUpload,
      failureCode: access.data.failureCode,
      job: deps.queue.get(access.data.id),
    });
    return true;
  }

  return false;
}
