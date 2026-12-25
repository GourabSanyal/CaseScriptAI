import { create } from 'zustand';

import { liveAuthService, type AuthService } from '@/services/auth/auth-service';
import { persistSession } from '@/services/auth/session-persist';

import type { AuthSession } from '@/types/auth';
import type { Result } from '@/types/result';

type AuthStore = {
  session: AuthSession | null;
  hasHydrated: boolean;
  lastError: string | null;
  signInWithGoogle: () => Promise<Result<AuthSession>>;
  restoreSession: () => Promise<void>;
  signOut: () => Promise<void>;
  establishSession: (session: AuthSession) => void;
  clearError: () => void;
  setLastError: (error: string) => void;
};

export const createAuthStore = (service: AuthService = liveAuthService) =>
  create<AuthStore>()((set) => ({
    session: null,
    hasHydrated: false,
    lastError: null,
    signInWithGoogle: async () => {
      const result = await service.signInWithGoogle();
      if (!result.success) {
        set({ lastError: result.error, session: null });
        return result;
      }
      set({ session: result.data, lastError: null });
      return result;
    },
    restoreSession: async () => {
      const result = await service.restoreSession();
      if (!result.success || !result.data) {
        set({ session: null, hasHydrated: true, lastError: result.success ? null : result.error });
        return;
      }
      set({ session: result.data, hasHydrated: true, lastError: null });
    },
    signOut: async () => {
      await service.signOut();
      set({ session: null, lastError: null });
    },
    establishSession: (session) => {
      set({ session, lastError: null });
      void persistSession(session);
    },
    clearError: () => set({ lastError: null }),
    setLastError: (error) => set({ lastError: error }),
  }));

export const useAuthStore = createAuthStore();
