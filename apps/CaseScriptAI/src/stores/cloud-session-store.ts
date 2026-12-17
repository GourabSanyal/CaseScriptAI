import { create } from 'zustand';

import { describeCloudError, logCloudError } from '@/services/cloud/cloud-config';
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

function fail(set: (partial: Partial<CloudSessionState>) => void, scope: string, code: string): false {
  logCloudError(scope, code);
  set({ busy: false, lastError: describeCloudError(code) });
  return false;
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

export const useCloudSessionStore = create<CloudSessionState>((set, get) => ({
  ...initial,

  signIn: async ({ baseUrl, role, userId, fetchFn }) => {
    set({ busy: true, lastError: null });
    const res = await devLogin({ baseUrl, role, userId, fetchFn });
    if (!res.success) return fail(set, 'signIn', res.error);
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
      return fail(set, 'createSession', 'not_signed_in');
    }
    set({ busy: true, lastError: null });
    const res = await createCloudSession({ baseUrl, token, fetchFn: params?.fetchFn });
    if (!res.success) return fail(set, 'createSession', res.error);
    set({ busy: false, sessionId: res.data.id, inviteCode: res.data.inviteCode });
    return true;
  },

  redeemInvite: async ({ inviteCode, fetchFn }) => {
    const { baseUrl, token, role } = get();
    if (!baseUrl || !token || role !== 'patient') {
      return fail(set, 'redeemInvite', 'not_signed_in');
    }
    set({ busy: true, lastError: null });
    const res = await redeemInviteCode({ baseUrl, token, inviteCode, fetchFn });
    if (!res.success) return fail(set, 'redeemInvite', res.error);
    set({ busy: false, sessionId: res.data.session.id });
    return true;
  },

  reset: () => set({ ...initial }),
}));
