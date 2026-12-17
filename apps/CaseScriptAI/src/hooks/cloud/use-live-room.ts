import { useEffect, useRef } from 'react';

import { useLiveCallStore } from '@/stores/live-call-store';
import type { LiveRoomHandle } from '@/services/cloud/livekit-room';

/**
 * Connects the LiveKit room for the current call token and keeps mic/camera
 * in sync with the call store. Disconnects on unmount; connect failures set
 * lastError (UI + Metro log) instead of crashing the screen.
 */
export function useLiveRoom(): void {
  const roomToken = useLiveCallStore((s) => s.roomToken);
  const muted = useLiveCallStore((s) => s.muted);
  const videoEnabled = useLiveCallStore((s) => s.videoEnabled);
  const setNetworkState = useLiveCallStore((s) => s.setNetworkState);
  const reportError = useLiveCallStore((s) => s.reportError);
  const handleRef = useRef<LiveRoomHandle | null>(null);

  useEffect(() => {
    if (!roomToken) return;
    let cancelled = false;
    const run = async () => {
      try {
        const { connectLiveRoom } = await import('@/services/cloud/livekit-room');
        const handle = await connectLiveRoom({
          url: roomToken.url,
          token: roomToken.token,
          onNetwork: setNetworkState,
        });
        if (cancelled) {
          await handle.disconnect();
          return;
        }
        handleRef.current = handle;
      } catch {
        if (!cancelled) reportError('livekit_connect_failed');
      }
    };
    void run();
    return () => {
      cancelled = true;
      const handle = handleRef.current;
      handleRef.current = null;
      if (handle) void handle.disconnect().catch(() => undefined);
    };
  }, [roomToken, setNetworkState, reportError]);

  useEffect(() => {
    void handleRef.current?.setMicrophone(!muted).catch(() => {
      reportError('livekit_media_failed');
    });
  }, [muted, reportError]);

  useEffect(() => {
    void handleRef.current?.setCamera(videoEnabled).catch(() => {
      reportError('livekit_media_failed');
    });
  }, [videoEnabled, reportError]);
}
