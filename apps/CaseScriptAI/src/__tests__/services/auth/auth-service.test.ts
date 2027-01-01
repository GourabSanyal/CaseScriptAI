import {
  finishGoogleRedirect,
  parseAuthRedirect,
  restoreSession,
  signInWithGoogle,
  signOut,
} from '@/services/auth/auth-service';

const mockMemory = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockMemory.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    mockMemory.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    mockMemory.delete(key);
  },
}));

describe('auth-service', () => {
  beforeEach(() => mockMemory.clear());

  it('reads access and refresh tokens from the OAuth redirect', () => {
    const parsed = parseAuthRedirect(
      'hereforyou://auth/callback#access_token=jwt-1&refresh_token=ref-1&expires_in=3600',
    );
    expect(parsed).toEqual({
      accessToken: 'jwt-1',
      refreshToken: 'ref-1',
    });
  });

  it('finishes sign-in when the app opens the Google return link', async () => {
    const result = await finishGoogleRedirect(
      'hereforyou://auth/callback#access_token=jwt-2&refresh_token=ref-2',
      {
        supabaseUrl: 'https://example.supabase.co',
        anonKey: 'anon',
        fetchUser: async () => ({ id: 'user-2', email: 'bea@example.com' }),
      },
    );
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.token).toBe('jwt-2');
    expect(mockMemory.get('hereforyou.auth.session')).toContain('jwt-2');
  });

  it('stores the session in secure storage after Google sign-in', async () => {
    const result = await signInWithGoogle({
      supabaseUrl: 'https://example.supabase.co',
      anonKey: 'anon',
      openAuth: async () =>
        'hereforyou://auth/callback#access_token=jwt-1&refresh_token=ref-1',
      fetchUser: async () => ({ id: 'user-1', email: 'ada@example.com' }),
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.token).toBe('jwt-1');
      expect(result.data.userId).toBe('user-1');
    }
    expect(mockMemory.get('hereforyou.auth.session')).toContain('jwt-1');
  });

  it('restores a stored session', async () => {
    mockMemory.set(
      'hereforyou.auth.session',
      JSON.stringify({
        role: null,
        displayName: 'Ada',
        token: 'jwt-1',
        refreshToken: 'ref-1',
        userId: 'user-1',
        createdAt: 1,
      }),
    );
    const result = await restoreSession({
      supabaseUrl: 'https://example.supabase.co',
      anonKey: 'anon',
      fetchUser: async () => ({ id: 'user-1', email: 'ada@example.com' }),
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data?.token).toBe('jwt-1');
  });

  it('clears secure storage on sign out', async () => {
    mockMemory.set('hereforyou.auth.session', '{"token":"jwt-1"}');
    await signOut();
    expect(mockMemory.get('hereforyou.auth.session')).toBeUndefined();
  });
});
