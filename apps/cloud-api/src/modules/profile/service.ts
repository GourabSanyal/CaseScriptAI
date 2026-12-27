import type { AgeBand, Profile, ProfileRepo, ProfileRole } from './types.js';

export type ProfileInput = {
  id: string;
  email: string | null;
  role: string;
  ageBand?: string;
  guardianId?: string;
  displayName?: string;
  therapistEmails: string[];
};

export type ProfileResult =
  | { ok: true; data: Profile }
  | { ok: false; status: number; code: string };

const ROLES: ProfileRole[] = ['patient', 'therapist', 'guardian'];
const BANDS: AgeBand[] = ['under_13', '13_17', '18_plus'];

export const saveProfile = async (repo: ProfileRepo, input: ProfileInput): Promise<ProfileResult> => {
  if (!ROLES.includes(input.role as ProfileRole)) {
    return { ok: false, status: 400, code: 'invalid_role' };
  }
  const role = input.role as ProfileRole;
  if (role === 'therapist') {
    const email = (input.email ?? '').toLowerCase();
    const allowed = input.therapistEmails.map((item) => item.toLowerCase());
    if (!email || !allowed.includes(email)) return { ok: false, status: 403, code: 'therapist_not_allowed' };
  }
  const ageBand = input.ageBand && BANDS.includes(input.ageBand as AgeBand) ? (input.ageBand as AgeBand) : null;
  if (role !== 'therapist' && !ageBand) return { ok: false, status: 400, code: 'age_band_required' };
  if ((ageBand === 'under_13' || ageBand === '13_17') && !input.guardianId) {
    return { ok: false, status: 400, code: 'guardian_required' };
  }
  const profile = await repo.upsert({
    id: input.id,
    role,
    ageBand: role === 'therapist' ? null : ageBand,
    guardianId: input.guardianId ?? null,
    displayName: input.displayName?.trim() || '',
  });
  if (!profile) return { ok: false, status: 409, code: 'role_locked' };
  return { ok: true, data: profile };
};
