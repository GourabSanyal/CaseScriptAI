import type { ConsentPatch, ConsentRepo, ConsentState } from './types.js';

export type ConsentResult =
  | { ok: true; data: ConsentState }
  | { ok: false; status: number; code: string };

const KEYS: (keyof ConsentState)[] = ['terms', 'shareChatSummary', 'recordSessions'];

export const saveConsents = async (
  repo: ConsentRepo,
  patientId: string,
  role: string | null,
  body: Record<string, unknown>,
): Promise<ConsentResult> => {
  if (role !== 'patient' && role !== 'guardian') {
    return { ok: false, status: 403, code: 'consents_forbidden' };
  }
  const patch: ConsentPatch = {};
  for (const key of KEYS) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'boolean') return { ok: false, status: 400, code: 'invalid_consent' };
    patch[key] = body[key];
  }
  return { ok: true, data: await repo.put(patientId, patch) };
};
