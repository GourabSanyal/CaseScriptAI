import { devLogin } from '@/services/cloud/cloud-auth-service';
import { redeemInviteCode } from '@/services/cloud/cloud-session-service';

const BASE = 'https://api.example.com';

describe('UI v0 cloud dev-login and invite redeem services', () => {
  it('devLogin posts role + userId and returns the bearer token', async () => {
    const fetchFn = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ token: 'jwt.a.b', role: 'therapist', userId: 'th_1' }),
    });
    const res = await devLogin({
      baseUrl: `${BASE}/`,
      role: 'therapist',
      userId: 'th_1',
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    expect(res).toEqual({ success: true, data: { token: 'jwt.a.b', role: 'therapist', userId: 'th_1' } });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE}/dev/login`);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ role: 'therapist', userId: 'th_1', displayName: 'th_1' });
  });

  it('devLogin surfaces a status-coded error when dev login is disabled', async () => {
    const fetchFn = jest.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) });
    const res = await devLogin({
      baseUrl: BASE,
      role: 'patient',
      userId: 'pt_1',
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    expect(res).toEqual({ success: false, error: 'dev_login_failed_404' });
  });

  it('redeemInviteCode sends the code with the patient token and returns the live session', async () => {
    const fetchFn = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        session: { id: 'sess_1', status: 'live', patientId: 'pt_1', inviteCode: 'ABCD1234', inviteExpiresAt: 1 },
        idempotent: false,
      }),
    });
    const res = await redeemInviteCode({
      baseUrl: BASE,
      token: 'tok',
      inviteCode: ' abcd1234 ',
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    expect(res.success).toBe(true);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE}/invites/redeem`);
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual({ inviteCode: 'ABCD1234' });
  });

  it('redeemInviteCode maps 404 to invite_not_found-style error', async () => {
    const fetchFn = jest.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) });
    const res = await redeemInviteCode({
      baseUrl: BASE,
      token: 'tok',
      inviteCode: 'NOPE',
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    expect(res).toEqual({ success: false, error: 'redeem_invite_failed_404' });
  });
});
