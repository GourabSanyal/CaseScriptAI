export type ProfileRole = 'patient' | 'therapist' | 'guardian' | 'operator';
export type AgeBand = 'under_13' | '13_17' | '18_plus';

export type Profile = {
  id: string;
  role: ProfileRole;
  ageBand: AgeBand | null;
  guardianId: string | null;
  displayName: string;
};

export type ProfileRepo = {
  get: (id: string) => Promise<Profile | null>;
  /** Returns null when the profile already exists with a different role. */
  upsert: (profile: Profile) => Promise<Profile | null>;
};
