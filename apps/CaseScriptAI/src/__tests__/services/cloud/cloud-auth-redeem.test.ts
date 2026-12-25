import { redeemInviteCode } from '@/services/cloud/cloud-session-service';

const BASE = 'https://api.example.com';

describe('cloud invite redeem service', () => {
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
