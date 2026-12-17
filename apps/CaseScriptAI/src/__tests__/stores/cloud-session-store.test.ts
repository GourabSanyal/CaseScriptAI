import { useCloudSessionStore } from '@/stores/cloud-session-store';

const BASE = 'https://api.example.com';

function jsonResponse(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

describe('UI v0 cloud-session-store', () => {
  beforeEach(() => {
    useCloudSessionStore.getState().reset();
  });

  it('therapist signs in with dev login, creates a session and exposes the invite code', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { token: 'th.jwt', role: 'therapist', userId: 'th_1' }))
      .mockResolvedValueOnce(
        jsonResponse(201, { id: 'sess_1', therapistId: 'th_1', patientId: null, status: 'scheduled', inviteCode: 'AB12CD34', inviteExpiresAt: 1 }),
      );
    const fetchTyped = fetchFn as unknown as typeof fetch;

    const signedIn = await useCloudSessionStore
      .getState()
      .signIn({ baseUrl: BASE, role: 'therapist', userId: 'th_1', fetchFn: fetchTyped });
    expect(signedIn).toBe(true);
    expect(useCloudSessionStore.getState().token).toBe('th.jwt');

    const created = await useCloudSessionStore.getState().createSession({ fetchFn: fetchTyped });
    expect(created).toBe(true);
    expect(useCloudSessionStore.getState().sessionId).toBe('sess_1');
    expect(useCloudSessionStore.getState().inviteCode).toBe('AB12CD34');
  });

  it('patient redeems an invite and gets the session id to join', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { token: 'pt.jwt', role: 'patient', userId: 'pt_1' }))
      .mockResolvedValueOnce(
        jsonResponse(200, { session: { id: 'sess_9', status: 'live', patientId: 'pt_1', inviteCode: 'AB12CD34', inviteExpiresAt: 1 }, idempotent: false }),
      );

    await useCloudSessionStore
      .getState()
      .signIn({ baseUrl: BASE, role: 'patient', userId: 'pt_1', fetchFn: fetchFn as unknown as typeof fetch });
    const ok = await useCloudSessionStore
      .getState()
      .redeemInvite({ inviteCode: 'ab12cd34', fetchFn: fetchFn as unknown as typeof fetch });

    expect(ok).toBe(true);
    expect(useCloudSessionStore.getState().sessionId).toBe('sess_9');
    expect(useCloudSessionStore.getState().role).toBe('patient');
  });

  it('refuses session actions before sign-in and records the error', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const ok = await useCloudSessionStore.getState().createSession({ fetchFn: jest.fn() as unknown as typeof fetch });
    expect(ok).toBe(false);
    expect(useCloudSessionStore.getState().lastError).toMatch(/sign in/i);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
