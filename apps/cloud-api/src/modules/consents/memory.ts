import { emptyConsents, type ConsentRepo, type ConsentState } from './types.js';

export const createMemoryConsents = (): ConsentRepo => {
  const rows = new Map<string, ConsentState>();
  return {
    get: async (patientId) => rows.get(patientId) ?? emptyConsents(),
    put: async (patientId, patch) => {
      const next = { ...(rows.get(patientId) ?? emptyConsents()), ...patch };
      rows.set(patientId, next);
      return next;
    },
  };
};
