import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { RealtimeProvider } from '../providers/realtime-provider.js';
import type { ConsentRepo } from '../modules/consents/types.js';
import type { ProfileRepo } from '../modules/profile/types.js';
import type { VerifyAccessToken } from '../services/auth-token.js';
import { IdempotentJobQueue } from '../services/job-queue.js';
import { InMemorySessionStore } from '../services/session-service.js';
import { bearerToken, sendJson } from './http-util.js';
import { handleConsentRoute } from './routes-consents.js';
import { handleProfileRoute } from './routes-profile.js';
import { handleSessionRoute } from './routes-session.js';

export function createCloudServer(opts: {
  verifyAccessToken: VerifyAccessToken;
  store?: InMemorySessionStore;
  realtime?: RealtimeProvider;
  queue?: IdempotentJobQueue;
  profiles?: ProfileRepo;
  consents?: ConsentRepo;
  therapistEmails?: string[];
}) {
  const store = opts.store ?? new InMemorySessionStore();
  const queue = opts.queue ?? new IdempotentJobQueue();

  return createServer(async (req, res) => {
    try {
      await handleRequest(req, res);
    } catch (err) {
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

    const token = bearerToken(req);
    const claims = token ? await opts.verifyAccessToken(token) : null;
    if (!claims) return sendJson(res, 401, { error: 'unauthorized' });

    const profileHandled = await handleProfileRoute(req, res, url, claims, {
      profiles: opts.profiles,
      therapistEmails: opts.therapistEmails ?? [],
    });
    if (profileHandled) return;

    const consentHandled = await handleConsentRoute(req, res, url, claims, opts.consents);
    if (consentHandled) return;

    const handled = await handleSessionRoute(req, res, url, claims, {
      store,
      queue,
      realtime: opts.realtime,
    });
    if (handled) return;
    return sendJson(res, 404, { error: 'not_found' });
  }
}
