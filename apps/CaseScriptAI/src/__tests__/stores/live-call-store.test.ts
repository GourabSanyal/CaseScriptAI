import { useLiveCallStore } from '@/stores/live-call-store';

describe('C2.2, C2.5, C2.6, C2.7 live-call-store', () => {
  beforeEach(() => {
    useLiveCallStore.getState().reset();
  });

  it('joins call, toggles mute & video-optional fallback, and buffers therapist local audio without uploading', async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          url: 'https://example.livekit.cloud',
          room: 'room_s1',
          token: 'a.b.c',
          identity: 'therapist_t1',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ audioObjectKey: 'recordings/s1.ogg', session: { status: 'queued' } }),
      });

    const ok = await useLiveCallStore.getState().joinCall({
      baseUrl: 'https://api.example.com',
      authToken: 'jwt',
      sessionId: 's1',
      role: 'therapist',
      fetchFn: mockFetch as unknown as typeof fetch,
    });
    expect(ok).toBe(true);
    expect(useLiveCallStore.getState().phase).toBe('live');

    useLiveCallStore.getState().toggleMute();
    expect(useLiveCallStore.getState().muted).toBe(true);

    useLiveCallStore.getState().toggleVideo();
    expect(useLiveCallStore.getState().videoEnabled).toBe(true);

    useLiveCallStore.getState().setNetworkState('offline');
    expect(useLiveCallStore.getState().phase).toBe('reconnecting');
    expect(useLiveCallStore.getState().poorConnection).toBe(true);
    expect(useLiveCallStore.getState().videoEnabled).toBe(false);

    useLiveCallStore.getState().setNetworkState('good');
    expect(useLiveCallStore.getState().phase).toBe('live');
    expect(useLiveCallStore.getState().poorConnection).toBe(false);

    useLiveCallStore.getState().appendBackupChunk('file:///chunk-0.m4a', 30);
    expect(useLiveCallStore.getState().backupBuffer?.totalDurationSec()).toBe(30);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const ended = await useLiveCallStore.getState().endCall({
      baseUrl: 'https://api.example.com',
      authToken: 'jwt',
      fetchFn: mockFetch as unknown as typeof fetch,
    });
    expect(ended).toBe(true);
    expect(useLiveCallStore.getState().audioObjectKey).toBe('recordings/s1.ogg');

    useLiveCallStore.getState().purgeLocalBackup();
    expect(useLiveCallStore.getState().backupBuffer).toBeNull();
  });
});
