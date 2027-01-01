import { createAuthStore } from '@/stores/auth-store';
import { homeHrefForRole } from '@/utils/home-href';

import type { AuthService } from '@/services/auth/auth-service';
import type { AuthSession } from '@/types/auth';

const session: AuthSession = {
  role: 'patient',
  displayName: 'Ada',
  token: 'supabase-jwt',
  userId: 'user-1',
  createdAt: 1,
};

const mockService = (overrides: Partial<AuthService> = {}): AuthService => ({
  signInWithGoogle: async () => ({ success: true, data: session }),
  restoreSession: async () => ({ success: true, data: session }),
  signOut: async () => undefined,
  finishGoogleRedirect: async () => ({ success: true, data: session }),
  ...overrides,
});

describe('auth-store', () => {
  it('signs in with the mocked Google service', async () => {
    const store = createAuthStore(mockService());
    const result = await store.getState().signInWithGoogle();
    expect(result.success).toBe(true);
    expect(store.getState().session?.token).toBe('supabase-jwt');
    expect(store.getState().session?.userId).toBe('user-1');
  });

  it('clears the session on sign out', async () => {
    const store = createAuthStore(mockService());
    await store.getState().signInWithGoogle();
    await store.getState().signOut();
    expect(store.getState().session).toBeNull();
  });

  it('restores a session from the mocked service', async () => {
    const store = createAuthStore(mockService());
    await store.getState().restoreSession();
    expect(store.getState().session?.displayName).toBe('Ada');
    expect(store.getState().hasHydrated).toBe(true);
  });

  it('keeps lastError when Google sign-in fails', async () => {
    const store = createAuthStore(
      mockService({
        signInWithGoogle: async () => ({ success: false, error: 'google_cancelled' }),
      }),
    );
    const result = await store.getState().signInWithGoogle();
    expect(result.success).toBe(false);
    expect(store.getState().session).toBeNull();
    expect(store.getState().lastError).toBe('google_cancelled');
  });

  it('stores the session from the Google return link', async () => {
    const store = createAuthStore(
      mockService({
        finishGoogleRedirect: async () => ({ success: true, data: session }),
      }),
    );
    const result = await store
      .getState()
      .finishGoogleRedirect('hereforyou://auth/callback#access_token=jwt');
    expect(result.success).toBe(true);
    expect(store.getState().session?.userId).toBe('user-1');
  });

  it('maps role to the route group home', () => {
    expect(homeHrefForRole(undefined)).toBe('/(auth)/welcome');
    expect(homeHrefForRole(null)).toBe('/(auth)/age-gate');
    expect(homeHrefForRole('therapist')).toBe('/(therapist)/today');
    expect(homeHrefForRole('patient')).toBe('/(patient)/home');
  });
});
