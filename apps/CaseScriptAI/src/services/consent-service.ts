import { getCloudApiBaseUrl } from '@/services/cloud/cloud-config';

import type { Result } from '@/types/result';

export type ConsentState = {
  terms: boolean;
  shareChatSummary: boolean;
  recordSessions: boolean;
};

export type ConsentService = {
  getConsents: (token: string, fetchFn?: typeof fetch) => Promise<Result<ConsentState>>;
  saveConsents: (
    token: string,
    patch: Partial<ConsentState>,
    fetchFn?: typeof fetch,
  ) => Promise<Result<ConsentState>>;
};

const request = async (
  token: string,
  init: RequestInit,
  fetchFn: typeof fetch = fetch,
): Promise<Result<ConsentState>> => {
  const baseUrl = getCloudApiBaseUrl();
  if (!baseUrl) return { success: false, error: 'cloud_unconfigured' };
  try {
    const res = await fetchFn(`${baseUrl.replace(/\/$/, '')}/consents`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) return { success: false, error: `consents_failed_${res.status}` };
    return { success: true, data: (await res.json()) as ConsentState };
  } catch {
    return { success: false, error: 'network_error' };
  }
};

export const liveConsentService: ConsentService = {
  getConsents: (token, fetchFn) => request(token, { method: 'GET' }, fetchFn),
  saveConsents: (token, patch, fetchFn) =>
    request(token, { method: 'PUT', body: JSON.stringify(patch) }, fetchFn),
};

export const getConsents = liveConsentService.getConsents;
export const saveConsents = liveConsentService.saveConsents;
