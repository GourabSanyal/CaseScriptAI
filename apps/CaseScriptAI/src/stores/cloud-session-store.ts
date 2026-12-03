import { create } from 'zustand';

import { devLogin } from '@/services/cloud/cloud-auth-service';
import { createCloudSession, redeemInviteCode } from '@/services/cloud/cloud-session-service';

type CloudRole = 'therapist' | 'patient';

interface CloudSessionState {
  baseUrl: string | null;
  token: string | null;
  role: CloudRole | null;
  userId: string | null;
  sessionId: string | null;
  inviteCode: string | null;
  lastError: string | null;
  busy: boolean;

  signIn: (params: {
    baseUrl: string;
    role: CloudRole;
    userId: string;
    fetchFn?: typeof fetch;
  }) => Promise<boolean>;
  createSession: (params?: { fetchFn?: typeof fetch }) => Promise<boolean>;
  redeemInvite: (params: { inviteCode: string; fetchFn?: typeof fetch }) => Promise<boolean>;
  reset: () => void;
}

const initial = {
  baseUrl: null,
  token: null,
  role: null,
  userId: null,
  sessionId: null,
  inviteCode: null,
  lastError: null,
  busy: false,
};

/** Cloud MVP test session state (UI v0). Holds only the signed-in identity and session ids. */
export const useCloudSessionStore = create<CloudSessionState>((set, get) => ({
  ...initial,

  signIn: async ({ baseUrl, role, userId, fetchFn }) => {
    set({ busy: true, lastError: null });
    const res = await devLogin({ baseUrl, role, userId, fetchFn });
    if (!res.success) {
      set({ busy: false, lastError: res.error });
      return false;
    }
    set({
      busy: false,
      baseUrl,
      token: res.data.token,
      role: res.data.role,
      userId: res.data.userId,
    });
    return true;
  },

  createSession: async (params) => {
    const { baseUrl, token, role } = get();
    if (!baseUrl || !token || role !== 'therapist') {
      set({ lastError: 'not_signed_in' });
      return false;
    }
    set({ busy: true, lastError: null });
    const res = await createCloudSession({ baseUrl, token, fetchFn: params?.fetchFn });
    if (!res.success) {
      set({ busy: false, lastError: res.error });
      return false;
    }
    set({ busy: false, sessionId: res.data.id, inviteCode: res.data.inviteCode });
    return true;
  },

  redeemInvite: async ({ inviteCode, fetchFn }) => {
    const { baseUrl, token, role } = get();
    if (!baseUrl || !token || role !== 'patient') {
      set({ lastError: 'not_signed_in' });
      return false;
    }
    set({ busy: true, lastError: null });
    const res = await redeemInviteCode({ baseUrl, token, inviteCode, fetchFn });
    if (!res.success) {
      set({ busy: false, lastError: res.error });
      return false;
    }
    set({ busy: false, sessionId: res.data.session.id });
    return true;
  },

  reset: () => set({ ...initial }),
}));
