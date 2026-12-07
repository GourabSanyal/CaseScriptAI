import { useEffect, useRef } from 'react';

import { useLiveCallStore } from '@/stores/live-call-store';
import type { LiveRoomHandle } from '@/services/cloud/livekit-room';

export function useLiveRoom(): void {
  const roomToken = useLiveCallStore((s) => s.roomToken);
  const muted = useLiveCallStore((s) => s.muted);
  const videoEnabled = useLiveCallStore((s) => s.videoEnabled);
  const setNetworkState = useLiveCallStore((s) => s.setNetworkState);
  const handleRef = useRef<LiveRoomHandle | null>(null);

  useEffect(() => {
    if (!roomToken) return;
    let cancelled = false;
    const run = async () => {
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
    };
    void run();
    return () => {
      cancelled = true;
      const handle = handleRef.current;
      handleRef.current = null;
      if (handle) void handle.disconnect();
    };
  }, [roomToken, setNetworkState]);

  useEffect(() => {
    void handleRef.current?.setMicrophone(!muted);
  }, [muted]);

  useEffect(() => {
    void handleRef.current?.setCamera(videoEnabled);
  }, [videoEnabled]);
}
