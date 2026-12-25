export type ConsentState = {
  terms: boolean;
  shareChatSummary: boolean;
  recordSessions: boolean;
};

export type ConsentPatch = Partial<ConsentState>;

export type ConsentRepo = {
  get: (patientId: string) => Promise<ConsentState>;
  put: (patientId: string, patch: ConsentPatch) => Promise<ConsentState>;
};

export const emptyConsents = (): ConsentState => ({
  terms: false,
  shareChatSummary: false,
  recordSessions: false,
});
