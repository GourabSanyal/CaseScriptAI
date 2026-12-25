import type { IncomingMessage, ServerResponse } from 'node:http';
import { saveProfile } from '../modules/profile/service.js';
import type { ProfileRepo } from '../modules/profile/types.js';
import type { AuthClaims } from '../services/auth-token.js';
import { readJson, sendJson } from './http-util.js';

export async function handleProfileRoute(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  claims: AuthClaims,
  deps: { profiles?: ProfileRepo; therapistEmails: string[] },
): Promise<boolean> {
  if (req.method !== 'POST' || url.pathname !== '/profile') return false;
  if (!deps.profiles) {
    sendJson(res, 503, { error: 'profile_unconfigured' });
    return true;
  }
  const body = await readJson(req);
  const result = await saveProfile(deps.profiles, {
    id: claims.sub,
    email: claims.email ?? null,
    role: typeof body.role === 'string' ? body.role : '',
    ageBand: typeof body.ageBand === 'string' ? body.ageBand : undefined,
    guardianId: typeof body.guardianId === 'string' ? body.guardianId : undefined,
    displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
    therapistEmails: deps.therapistEmails,
  });
  sendJson(res, result.ok ? 200 : result.status, result.ok ? result.data : { error: result.code });
  return true;
}
