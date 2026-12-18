import { createHmac } from 'node:crypto';
import type { UserRole } from '../services/auth-token.js';

export interface RealtimeTokenResult {
  url: string;
  room: string;
  token: string;
  identity: string;
}

export interface RecordingStartResult {
  egressId: string;
  objectKey: string;
}

export interface RecordingStopResult {
  egressId: string;
  objectKey: string;
  status: string;
}

export interface RealtimeProvider {
  mintRoomToken(input: { sessionId: string; userId: string; role: UserRole }): RealtimeTokenResult;
  startRecording(input: { sessionId: string; objectKey: string }): Promise<RecordingStartResult>;
  stopRecording(input: { egressId: string; objectKey: string }): Promise<RecordingStopResult>;
}

export interface LiveKitConfig {
  url: string;
  apiKey: string;
  apiSecret: string;
  s3: {
    accessKey: string;
    secretKey: string;
    region: string;
    bucket: string;
    endpoint: string;
  };
  fetchFn?: typeof fetch;
}

function b64url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

export class LiveKitRealtimeProvider implements RealtimeProvider {
  private readonly cfg: LiveKitConfig;
  private readonly fetchFn: typeof fetch;

  constructor(cfg: LiveKitConfig) {
    this.cfg = cfg;
    this.fetchFn = cfg.fetchFn ?? fetch;
  }

  mintRoomToken(input: { sessionId: string; userId: string; role: UserRole }): RealtimeTokenResult {
    const now = Math.floor(Date.now() / 1000);
    const room = `room_${input.sessionId}`;
    const identity = `${input.role}_${input.userId}`;
    const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = b64url(
      JSON.stringify({
        iss: this.cfg.apiKey,
        sub: identity,
        nbf: now,
        exp: now + 3600,
        video: { roomJoin: true, room, canPublish: true, canSubscribe: true },
      }),
    );
    const sig = createHmac('sha256', this.cfg.apiSecret)
      .update(`${header}.${payload}`)
      .digest('base64url');
    return { url: this.cfg.url, room, token: `${header}.${payload}.${sig}`, identity };
  }

  /** Egress Twirp calls require a roomRecord grant (not roomJoin). */
  private mintEgressToken(): string {
    const now = Math.floor(Date.now() / 1000);
    const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = b64url(
      JSON.stringify({
        iss: this.cfg.apiKey,
        sub: 'egress',
        nbf: now,
        exp: now + 600,
        video: { roomRecord: true },
      }),
    );
    const sig = createHmac('sha256', this.cfg.apiSecret)
      .update(`${header}.${payload}`)
      .digest('base64url');
    return `${header}.${payload}.${sig}`;
  }

  /** Twirp is HTTPS; clients still get cfg.url (often wss://). */
  private apiBase(): string {
    return this.cfg.url.replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:');
  }

  async startRecording(input: { sessionId: string; objectKey: string }): Promise<RecordingStartResult> {
    const room = `room_${input.sessionId}`;
    const token = this.mintEgressToken();
    const res = await this.fetchFn(`${this.apiBase()}/twirp/livekit.Egress/StartRoomCompositeEgress`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_name: room,
        audio_only: true,
        file_outputs: [
          {
            file_type: 'OGG',
            filepath: input.objectKey,
            s3: {
              access_key: this.cfg.s3.accessKey,
              secret: this.cfg.s3.secretKey,
              region: this.cfg.s3.region,
              bucket: this.cfg.s3.bucket,
              endpoint: this.cfg.s3.endpoint,
            },
          },
        ],
      }),
    });
    if (!res.ok) throw new Error(`egress_start_failed_${res.status}`);
    const body = (await res.json()) as { egress_id: string };
    return { egressId: body.egress_id, objectKey: input.objectKey };
  }

  async stopRecording(input: { egressId: string; objectKey: string }): Promise<RecordingStopResult> {
    const token = this.mintEgressToken();
    const res = await this.fetchFn(`${this.apiBase()}/twirp/livekit.Egress/StopEgress`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ egress_id: input.egressId }),
    });
    if (!res.ok) throw new Error(`egress_stop_failed_${res.status}`);
    const body = (await res.json()) as { status?: string };
    return {
      egressId: input.egressId,
      objectKey: input.objectKey,
      status: body.status ?? 'EGRESS_COMPLETE',
    };
  }
}

const REQUIRED_LIVEKIT_ENV = ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'] as const;
const REQUIRED_S3_ENV = [
  'RECORDING_S3_ACCESS_KEY',
  'RECORDING_S3_SECRET_KEY',
  'RECORDING_S3_REGION',
  'RECORDING_S3_BUCKET',
  'RECORDING_S3_ENDPOINT',
] as const;

/** null = LiveKit off (realtime routes → 503). Throws if only partially configured. */
export function realtimeFromEnv(
  env: Record<string, string | undefined>,
  fetchFn?: typeof fetch,
): LiveKitRealtimeProvider | null {
  const anySet = [...REQUIRED_LIVEKIT_ENV, ...REQUIRED_S3_ENV].some((k) => env[k]);
  if (!anySet) return null;
  for (const key of [...REQUIRED_LIVEKIT_ENV, ...REQUIRED_S3_ENV]) {
    if (!env[key]) throw new Error(`${key} is required when LiveKit is configured`);
  }
  return new LiveKitRealtimeProvider({
    url: env.LIVEKIT_URL!,
    apiKey: env.LIVEKIT_API_KEY!,
    apiSecret: env.LIVEKIT_API_SECRET!,
    s3: {
      accessKey: env.RECORDING_S3_ACCESS_KEY!,
      secretKey: env.RECORDING_S3_SECRET_KEY!,
      region: env.RECORDING_S3_REGION!,
      bucket: env.RECORDING_S3_BUCKET!,
      endpoint: env.RECORDING_S3_ENDPOINT!,
    },
    fetchFn,
  });
}
