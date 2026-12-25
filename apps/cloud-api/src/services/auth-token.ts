export type UserRole = 'therapist' | 'patient';

export interface AuthClaims {
  sub: string;
  role: UserRole | null;
}

export type VerifyAccessToken = (token: string) => Promise<AuthClaims | null> | AuthClaims | null;

export async function verifySupabaseJwt(
  token: string,
  opts: {
    supabaseUrl: string;
    serviceRoleKey: string;
    fetchFn?: typeof fetch;
    lookupRole?: (userId: string) => Promise<UserRole | null>;
  },
): Promise<AuthClaims | null> {
  if (!token) return null;
  const fetchFn = opts.fetchFn ?? fetch;
  const res = await fetchFn(`${opts.supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: opts.serviceRoleKey,
    },
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { id?: string };
  if (!body.id) return null;
  const role = opts.lookupRole ? await opts.lookupRole(body.id) : null;
  return { sub: body.id, role };
}
