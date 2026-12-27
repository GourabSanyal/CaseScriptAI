import { getCloudApiBaseUrl } from '@/services/cloud/cloud-config';
import type { UserRole } from '@/types/auth';
import type { AgeBand } from '@/utils/age-gate';
import type { Result } from '@/types/result';

export type ProfileResponse = {
  id: string;
  role: UserRole;
  ageBand: AgeBand | null;
  guardianId: string | null;
  displayName: string;
};

export const saveProfile = async (input: {
  token: string;
  role: UserRole;
  ageBand?: AgeBand;
  displayName?: string;
  fetchFn?: typeof fetch;
}): Promise<Result<ProfileResponse>> => {
  const baseUrl = getCloudApiBaseUrl();
  if (!baseUrl) return { success: false, error: 'cloud_unconfigured' };
  const fn = input.fetchFn ?? fetch;
  try {
    const res = await fn(`${baseUrl.replace(/\/$/, '')}/profile`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${input.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: input.role,
        ageBand: input.ageBand,
        displayName: input.displayName,
      }),
    });
    if (res.status === 409) {
      return { success: false, error: 'This Google account is already registered with a different role.' };
    }
    if (!res.ok) return { success: false, error: `profile_failed_${res.status}` };
    return { success: true, data: (await res.json()) as ProfileResponse };
  } catch {
    return { success: false, error: 'network_error' };
  }
};
