import type { Result } from '@/types/result';

export interface CloudSessionDto {
  id: string;
  therapistId: string;
  patientId: string | null;
  status: 'scheduled' | 'live';
  inviteCode: string;
  inviteExpiresAt: number;
}

export interface CloudJoinResponse {
  session: CloudSessionDto;
  idempotent: boolean;
}

export async function createCloudSession(params: {
  baseUrl: string;
  token: string;
  assignedPatientId?: string;
  fetchFn?: typeof fetch;
}): Promise<Result<CloudSessionDto>> {
  const fn = params.fetchFn ?? fetch;
  try {
    const res = await fn(`${params.baseUrl.replace(/\/$/, '')}/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(
        params.assignedPatientId ? { assignedPatientId: params.assignedPatientId } : {},
      ),
    });
    if (!res.ok) return { success: false, error: `create_session_failed_${res.status}` };
    const data = (await res.json()) as CloudSessionDto;
    return { success: true, data };
  } catch {
    return { success: false, error: 'network_error' };
  }
}

export async function joinCloudSession(params: {
  baseUrl: string;
  token: string;
  sessionId: string;
  inviteCode: string;
  fetchFn?: typeof fetch;
}): Promise<Result<CloudJoinResponse>> {
  const fn = params.fetchFn ?? fetch;
  try {
    const res = await fn(
      `${params.baseUrl.replace(/\/$/, '')}/sessions/${encodeURIComponent(params.sessionId)}/join`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ inviteCode: params.inviteCode.trim().toUpperCase() }),
      },
    );
    if (!res.ok) return { success: false, error: `join_session_failed_${res.status}` };
    const data = (await res.json()) as CloudJoinResponse;
    return { success: true, data };
  } catch {
    return { success: false, error: 'network_error' };
  }
}

export interface RedeemInviteResponse {
  session: CloudSessionDto;
  idempotent: boolean;
}

/** Patient-side: exchange an invite code for the live session (cloud-api `POST /invites/redeem`). */
export async function redeemInviteCode(params: {
  baseUrl: string;
  token: string;
  inviteCode: string;
  fetchFn?: typeof fetch;
}): Promise<Result<RedeemInviteResponse>> {
  const fn = params.fetchFn ?? fetch;
  try {
    const res = await fn(`${params.baseUrl.replace(/\/$/, '')}/invites/redeem`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ inviteCode: params.inviteCode.trim().toUpperCase() }),
    });
    if (!res.ok) return { success: false, error: `redeem_invite_failed_${res.status}` };
    const data = (await res.json()) as RedeemInviteResponse;
    return { success: true, data };
  } catch {
    return { success: false, error: 'network_error' };
  }
}
