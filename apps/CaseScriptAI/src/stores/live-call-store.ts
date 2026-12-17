import { create } from 'zustand';
import { describeCloudError, logCloudError } from '@/services/cloud/cloud-config';
import {
  endCloudCall,
  fetchRealtimeToken,
  type RealtimeRoomToken,
} from '@/services/cloud/live-call-service';
import { LocalBackupBuffer } from '@/services/cloud/local-backup-buffer';

export type CallPhase = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'ending' | 'ended';

interface LiveCallState {
  phase: CallPhase;
  sessionId: string | null;
  roomToken: RealtimeRoomToken | null;
  muted: boolean;
  videoEnabled: boolean;
  poorConnection: boolean;
  audioOnlyFallback: boolean;
  backupBuffer: LocalBackupBuffer | null;
  lastError: string | null;
  audioObjectKey: string | null;

  joinCall: (params: {
    baseUrl: string;
    authToken: string;
    sessionId: string;
    role: 'therapist' | 'patient';
    fetchFn?: typeof fetch;
  }) => Promise<boolean>;
  toggleMute: () => void;
  toggleVideo: () => void;
  setNetworkState: (state: 'good' | 'poor' | 'offline') => void;
  appendBackupChunk: (uri: string, durationSec: number) => void;
  endCall: (params: {
    baseUrl: string;
    authToken: string;
    fetchFn?: typeof fetch;
  }) => Promise<boolean>;
  purgeLocalBackup: () => void;
  /** Surfaces LiveKit/media failures without crashing the call screen. */
  reportError: (code: string) => void;
  reset: () => void;
}

export const useLiveCallStore = create<LiveCallState>((set, get) => ({
  phase: 'idle',
  sessionId: null,
  roomToken: null,
  muted: false,
  videoEnabled: false,
  poorConnection: false,
  audioOnlyFallback: true,
  backupBuffer: null,
  lastError: null,
  audioObjectKey: null,

  joinCall: async ({ baseUrl, authToken, sessionId, role, fetchFn }) => {
    set({ phase: 'connecting', sessionId, lastError: null });
    const res = await fetchRealtimeToken({ baseUrl, authToken, sessionId, fetchFn });
    if (!res.success) {
      logCloudError('joinCall', res.error);
      set({ phase: 'idle', lastError: describeCloudError(res.error) });
      return false;
    }
    set({
      phase: 'live',
      roomToken: res.data,
      backupBuffer: role === 'therapist' ? new LocalBackupBuffer(sessionId) : null,
    });
    return true;
  },

  toggleMute: () => set((s) => ({ muted: !s.muted })),

  toggleVideo: () =>
    set((s) => ({
      videoEnabled: !s.videoEnabled,
      audioOnlyFallback: s.videoEnabled,
    })),

  setNetworkState: (state) => {
    if (state === 'offline') {
      set({ phase: 'reconnecting', poorConnection: true, videoEnabled: false, audioOnlyFallback: true });
      return;
    }
    if (state === 'poor') {
      set({ poorConnection: true, videoEnabled: false, audioOnlyFallback: true });
      return;
    }
    set((s) => ({
      phase: s.phase === 'reconnecting' ? 'live' : s.phase,
      poorConnection: false,
    }));
  },

  appendBackupChunk: (uri, durationSec) => {
    const buf = get().backupBuffer;
    if (buf && !buf.isPurged()) buf.appendChunk(uri, durationSec);
  },

  endCall: async ({ baseUrl, authToken, fetchFn }) => {
    const sessionId = get().sessionId;
    if (!sessionId) return false;
    set({ phase: 'ending', lastError: null });
    const res = await endCloudCall({ baseUrl, authToken, sessionId, fetchFn });
    if (!res.success) {
      logCloudError('endCall', res.error);
      set({ phase: 'live', lastError: describeCloudError(res.error) });
      return false;
    }
    set({ phase: 'ended', audioObjectKey: res.data.audioObjectKey });
    return true;
  },

  purgeLocalBackup: () => {
    const buf = get().backupBuffer;
    if (buf && !buf.isPurged()) buf.purge();
    set({ backupBuffer: null });
  },

  reportError: (code) => {
    logCloudError('liveRoom', code);
    if (code === 'livekit_connect_failed') {
      set({ lastError: describeCloudError(code), phase: 'idle', roomToken: null });
      return;
    }
    set({ lastError: describeCloudError(code) });
  },

  reset: () =>
    set({
      phase: 'idle',
      sessionId: null,
      roomToken: null,
      muted: false,
      videoEnabled: false,
      poorConnection: false,
      audioOnlyFallback: true,
      backupBuffer: null,
      lastError: null,
      audioObjectKey: null,
    }),
}));
