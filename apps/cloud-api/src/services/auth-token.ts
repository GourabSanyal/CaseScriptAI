import { createHmac, timingSafeEqual } from 'node:crypto';

export type UserRole = 'therapist' | 'patient';

export interface AuthClaims {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}

function b64url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

export function signAuthToken(
  payload: { sub: string; role: UserRole },
  secret: string,
  ttlSeconds = 3600,
): string {
  if (!secret) throw new Error('AUTH_JWT_SECRET is required');
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(
    JSON.stringify({ sub: payload.sub, role: payload.role, iat: now, exp: now + ttlSeconds }),
  );
  const sig = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyAuthToken(token: string, secret: string, nowSec = Math.floor(Date.now() / 1000)): AuthClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AuthClaims;
    if (claims.role !== 'therapist' && claims.role !== 'patient') return null;
    if (typeof claims.sub !== 'string' || !claims.sub) return null;
    if (typeof claims.exp !== 'number' || claims.exp <= nowSec) return null;
    return claims;
  } catch {
    return null;
  }
}
