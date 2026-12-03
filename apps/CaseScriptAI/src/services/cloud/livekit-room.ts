/**
 * LiveKit client wrapper. Native-only: importing this pulls in WebRTC, so keep it out of
 * Jest-tested modules. Screens/hooks call it; stores never do.
 */
import { AudioSession, registerGlobals } from '@livekit/react-native';
import { ConnectionQuality, Room, RoomEvent } from 'livekit-client';

registerGlobals();

export type NetworkSignal = 'good' | 'poor' | 'offline';

export interface LiveRoomHandle {
  room: Room;
  setMicrophone: (enabled: boolean) => Promise<void>;
  setCamera: (enabled: boolean) => Promise<void>;
  disconnect: () => Promise<void>;
}

export async function connectLiveRoom(params: {
  url: string;
  token: string;
  onNetwork: (signal: NetworkSignal) => void;
}): Promise<LiveRoomHandle> {
  await AudioSession.startAudioSession();
  const room = new Room({ adaptiveStream: true, dynacast: true });

  room.on(RoomEvent.Reconnecting, () => params.onNetwork('offline'));
  room.on(RoomEvent.Reconnected, () => params.onNetwork('good'));
  room.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
    if (!participant?.isLocal) return;
    if (quality === ConnectionQuality.Poor || quality === ConnectionQuality.Lost) {
      params.onNetwork('poor');
    } else if (quality === ConnectionQuality.Good || quality === ConnectionQuality.Excellent) {
      params.onNetwork('good');
    }
  });

  await room.connect(params.url, params.token);
  await room.localParticipant.setMicrophoneEnabled(true);

  return {
    room,
    setMicrophone: async (enabled) => {
      await room.localParticipant.setMicrophoneEnabled(enabled);
    },
    setCamera: async (enabled) => {
      await room.localParticipant.setCameraEnabled(enabled);
    },
    disconnect: async () => {
      await room.disconnect();
      await AudioSession.stopAudioSession();
    },
  };
}
