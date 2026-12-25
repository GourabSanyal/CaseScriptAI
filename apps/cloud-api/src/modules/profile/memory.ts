import type { Profile, ProfileRepo } from './types.js';

export const createMemoryProfiles = (): ProfileRepo => {
  const rows = new Map<string, Profile>();
  return {
    get: async (id) => rows.get(id) ?? null,
    upsert: async (profile) => {
      rows.set(profile.id, profile);
      return profile;
    },
  };
};
