import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { verifyAuthToken } from '../services/auth-token.js';
import { InMemorySessionStore } from '../services/session-service.js';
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

export function createCloudServer(opts: {
  jwtSecret: string;
  store?: InMemorySessionStore;
  realtime?: RealtimeProvider;
}) {
  const store = opts.store ?? new InMemorySessionStore();

  return createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://localhost');

    if (method === 'GET' && url.pathname === '/health') {
      return sendJson(res, 200, { ok: true });
    }

    const token = bearerToken(req);
    const claims = token ? verifyAuthToken(token, opts.jwtSecret) : null;
    if (!claims) return sendJson(res, 401, { error: 'unauthorized' });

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
      const objectKey = access.data.audioObjectKey ?? `recordings/${access.data.id}.ogg`;
      if (opts.realtime && access.data.egressId) {
        await opts.realtime.stopRecording({ egressId: access.data.egressId, objectKey });
      }
      const finalized = store.markFinalized(access.data.id, objectKey);
      return sendJson(res, 200, { session: finalized, audioObjectKey: objectKey });
    }

    return sendJson(res, 404, { error: 'not_found' });
  });
}
