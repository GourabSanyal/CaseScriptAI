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
  upsert: (profile: Profile) => Promise<Profile>;
};
