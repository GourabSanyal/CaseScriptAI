import type { IncomingMessage, ServerResponse } from 'node:http';
import { saveConsents } from '../modules/consents/service.js';
import type { ConsentRepo } from '../modules/consents/types.js';
import type { AuthClaims } from '../services/auth-token.js';
import { readJson, sendJson } from './http-util.js';

export async function handleConsentRoute(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  claims: AuthClaims,
  consents?: ConsentRepo,
): Promise<boolean> {
  if (url.pathname !== '/consents') return false;
  if (req.method !== 'PUT' && req.method !== 'GET') return false;
  if (!consents) {
    sendJson(res, 503, { error: 'consents_unconfigured' });
    return true;
  }
  if (claims.role !== 'patient' && claims.role !== 'guardian') {
    sendJson(res, 403, { error: 'consents_forbidden' });
    return true;
  }
  if (req.method === 'GET') {
    sendJson(res, 200, await consents.get(claims.sub));
    return true;
  }
  const result = await saveConsents(consents, claims.sub, claims.role, await readJson(req));
  sendJson(res, result.ok ? 200 : result.status, result.ok ? result.data : { error: result.code });
  return true;
}
