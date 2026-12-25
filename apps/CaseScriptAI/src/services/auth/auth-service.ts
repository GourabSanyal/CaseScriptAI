import * as WebBrowser from 'expo-web-browser';

import type { AuthSession as AppSession } from '@/types/auth';
import type { Result } from '@/types/result';

import { clearAuthBlob, readAuthBlob, writeAuthBlob } from './auth-storage';

WebBrowser.maybeCompleteAuthSession();

export type AuthUser = { id: string; email?: string | null };

export type AuthService = {
  signInWithGoogle: () => Promise<Result<AppSession>>;
  restoreSession: () => Promise<Result<AppSession | null>>;
  signOut: () => Promise<void>;
};

type StoredSession = AppSession & { refreshToken: string };

type SignInOpts = {
  supabaseUrl?: string;
  anonKey?: string;
  openAuth?: (url: string, redirectTo: string) => Promise<string | null>;
  fetchUser?: (token: string) => Promise<AuthUser | null>;
};

type RestoreOpts = {
  supabaseUrl?: string;
  anonKey?: string;
  fetchUser?: (token: string) => Promise<AuthUser | null>;
};

const envUrl = () => process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const envKey = () => process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const parseAuthRedirect = (
  url: string,
): { accessToken: string; refreshToken: string } | null => {
  const hash = url.includes('#') ? url.slice(url.indexOf('#') + 1) : '';
  const query = url.includes('?') ? url.slice(url.indexOf('?') + 1).split('#')[0] : '';
  const params = new URLSearchParams(hash || query);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !refreshToken) return null;
  return { accessToken, refreshToken };
};

const defaultFetchUser = async (
  supabaseUrl: string,
  anonKey: string,
  token: string,
): Promise<AuthUser | null> => {
  const res = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: anonKey },
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { id?: string; email?: string };
  return body.id ? { id: body.id, email: body.email } : null;
};

const persist = async (session: StoredSession): Promise<void> => {
  await writeAuthBlob(JSON.stringify(session));
};

const toPublic = (stored: StoredSession): AppSession => ({
  role: stored.role,
  displayName: stored.displayName,
  token: stored.token,
  userId: stored.userId,
  createdAt: stored.createdAt,
});

export const signInWithGoogle = async (opts: SignInOpts = {}): Promise<Result<AppSession>> => {
  const supabaseUrl = opts.supabaseUrl ?? envUrl();
  const anonKey = opts.anonKey ?? envKey();
  if (!supabaseUrl || !anonKey) return { success: false, error: 'supabase_unconfigured' };

  const redirectTo = 'hereforyou://auth/callback';
  const authUrl =
    `${supabaseUrl.replace(/\/$/, '')}/auth/v1/authorize` +
    `?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
  const openAuth =
    opts.openAuth ??
    (async (url, redirect) => {
      const result = await WebBrowser.openAuthSessionAsync(url, redirect);
      return result.type === 'success' ? result.url : null;
    });
  const redirected = await openAuth(authUrl, redirectTo);
  if (!redirected) return { success: false, error: 'google_cancelled' };
  const tokens = parseAuthRedirect(redirected);
  if (!tokens) return { success: false, error: 'google_tokens_missing' };

  const fetchUser = opts.fetchUser ?? ((token) => defaultFetchUser(supabaseUrl, anonKey, token));
  const user = await fetchUser(tokens.accessToken);
  if (!user) return { success: false, error: 'auth_invalid' };

  const session: StoredSession = {
    role: null,
    displayName: user.email ?? 'Member',
    token: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    userId: user.id,
    createdAt: Date.now(),
  };
  await persist(session);
  return { success: true, data: toPublic(session) };
};

export const restoreSession = async (opts: RestoreOpts = {}): Promise<Result<AppSession | null>> => {
  const raw = await readAuthBlob();
  if (!raw) return { success: true, data: null };
  let stored: StoredSession;
  try {
    stored = JSON.parse(raw) as StoredSession;
  } catch {
    await clearAuthBlob();
    return { success: true, data: null };
  }
  const supabaseUrl = opts.supabaseUrl ?? envUrl();
  const anonKey = opts.anonKey ?? envKey();
  const fetchUser =
    opts.fetchUser ??
    ((token: string) => defaultFetchUser(supabaseUrl, anonKey, token));
  const user = supabaseUrl && anonKey ? await fetchUser(stored.token) : { id: stored.userId };
  if (!user) {
    await clearAuthBlob();
    return { success: true, data: null };
  }
  return { success: true, data: toPublic(stored) };
};

export const signOut = async (): Promise<void> => {
  await clearAuthBlob();
};

export const liveAuthService: AuthService = {
  signInWithGoogle: () => signInWithGoogle(),
  restoreSession: () => restoreSession(),
  signOut,
};
