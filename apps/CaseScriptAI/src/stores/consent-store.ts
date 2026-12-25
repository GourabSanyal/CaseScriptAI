import { create } from 'zustand';

import { liveConsentService, type ConsentService, type ConsentState } from '@/services/consent-service';

import type { Result } from '@/types/result';

const empty: ConsentState = { terms: false, shareChatSummary: false, recordSessions: false };

type ConsentStore = {
  consents: ConsentState;
  lastError: string | null;
  load: (token: string) => Promise<Result<ConsentState>>;
  save: (token: string, patch: Partial<ConsentState>) => Promise<Result<ConsentState>>;
};

export const createConsentStore = (service: ConsentService = liveConsentService) =>
  create<ConsentStore>()((set) => ({
    consents: empty,
    lastError: null,
    load: async (token) => {
      const result = await service.getConsents(token);
      if (!result.success) {
        set({ lastError: result.error });
        return result;
      }
      set({ consents: result.data, lastError: null });
      return result;
    },
    save: async (token, patch) => {
      const result = await service.saveConsents(token, patch);
      if (!result.success) {
        set({ lastError: result.error });
        return result;
      }
      set({ consents: result.data, lastError: null });
      return result;
    },
  }));

export const useConsentStore = createConsentStore();
