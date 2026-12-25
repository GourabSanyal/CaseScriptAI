import { createConsentStore } from '@/stores/consent-store';

import type { ConsentService } from '@/services/consent-service';

const mockService = (overrides: Partial<ConsentService> = {}): ConsentService => ({
  getConsents: async () => ({
    success: true,
    data: { terms: false, shareChatSummary: false, recordSessions: false },
  }),
  saveConsents: async (_token, patch) => ({
    success: true,
    data: {
      terms: Boolean(patch.terms),
      shareChatSummary: Boolean(patch.shareChatSummary),
      recordSessions: Boolean(patch.recordSessions),
    },
  }),
  ...overrides,
});

describe('consent-store', () => {
  it('saves independent consents', async () => {
    const store = createConsentStore(mockService());
    await store.getState().save('jwt', { terms: true });
    expect(store.getState().consents.terms).toBe(true);
    expect(store.getState().consents.recordSessions).toBe(false);
  });

  it('persists a recording revoke from the service', async () => {
    const store = createConsentStore(
      mockService({
        saveConsents: async () => ({
          success: true,
          data: { terms: true, shareChatSummary: true, recordSessions: false },
        }),
      }),
    );
    await store.getState().save('jwt', { recordSessions: false });
    expect(store.getState().consents.recordSessions).toBe(false);
    expect(store.getState().consents.terms).toBe(true);
  });
});
