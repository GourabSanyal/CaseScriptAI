import type { Profile, ProfileRepo } from './types.js';

export const createMemoryProfiles = (): ProfileRepo => {
  const rows = new Map<string, Profile>();
  return {
    get: async (id) => rows.get(id) ?? null,
    upsert: async (profile) => {
      const existing = rows.get(profile.id);
      if (existing && existing.role !== profile.role) return null;
      rows.set(profile.id, profile);
      return profile;
    },
  };
};
