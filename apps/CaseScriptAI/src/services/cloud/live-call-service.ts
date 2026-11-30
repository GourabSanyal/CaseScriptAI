import type { Result } from '@/types/result';

export interface RealtimeRoomToken {
  url: string;
  room: string;
  token: string;
  identity: string;
}

export interface EndCallResult {
  audioObjectKey: string;
  status: string;
}

export async function fetchRealtimeToken(params: {
  baseUrl: string;
  authToken: string;
  sessionId: string;
  fetchFn?: typeof fetch;
}): Promise<Result<RealtimeRoomToken>> {
  const fn = params.fetchFn ?? fetch;
  try {
    const res = await fn(
      `${params.baseUrl.replace(/\/$/, '')}/sessions/${encodeURIComponent(params.sessionId)}/realtime-token`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${params.authToken}` },
      },
    );
    if (!res.ok) return { success: false, error: `realtime_token_failed_${res.status}` };
    const data = (await res.json()) as RealtimeRoomToken;
    return { success: true, data };
  } catch {
    return { success: false, error: 'network_error' };
  }
}

export async function endCloudCall(params: {
  baseUrl: string;
  authToken: string;
  sessionId: string;
  fetchFn?: typeof fetch;
}): Promise<Result<EndCallResult>> {
  const fn = params.fetchFn ?? fetch;
  try {
    const res = await fn(
      `${params.baseUrl.replace(/\/$/, '')}/sessions/${encodeURIComponent(params.sessionId)}/end`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${params.authToken}` },
      },
    );
    if (!res.ok) return { success: false, error: `end_call_failed_${res.status}` };
    const body = (await res.json()) as { audioObjectKey: string; session?: { status?: string } };
    return {
      success: true,
      data: {
        audioObjectKey: body.audioObjectKey,
        status: body.session?.status ?? 'queued',
      },
    };
  } catch {
    return { success: false, error: 'network_error' };
  }
}
