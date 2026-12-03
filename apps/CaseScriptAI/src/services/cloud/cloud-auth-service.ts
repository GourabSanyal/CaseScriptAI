import type { Result } from '@/types/result';

export interface DevLoginResponse {
  token: string;
  role: 'therapist' | 'patient';
  userId: string;
}

/**
 * Dev-only identity shortcut against cloud-api `POST /dev/login`.
 * Replace with Clerk-issued tokens before any real patient data flows.
 */
export async function devLogin(params: {
  baseUrl: string;
  role: 'therapist' | 'patient';
  userId: string;
  displayName?: string;
  fetchFn?: typeof fetch;
}): Promise<Result<DevLoginResponse>> {
  const fn = params.fetchFn ?? fetch;
  try {
    const res = await fn(`${params.baseUrl.replace(/\/$/, '')}/dev/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: params.role,
        userId: params.userId,
        displayName: params.displayName ?? params.userId,
      }),
    });
    if (!res.ok) return { success: false, error: `dev_login_failed_${res.status}` };
    const data = (await res.json()) as DevLoginResponse;
    return { success: true, data };
  } catch {
    return { success: false, error: 'network_error' };
  }
}
