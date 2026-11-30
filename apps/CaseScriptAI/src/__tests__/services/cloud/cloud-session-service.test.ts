import {
  createCloudSession,
  joinCloudSession,
} from '@/services/cloud/cloud-session-service';

describe('C1.5 cloud-session-service', () => {
  it('creates a session with therapist bearer token', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        id: 'sess_1',
        therapistId: 'th_1',
        patientId: null,
        status: 'scheduled',
        inviteCode: 'ABCD1234',
        inviteExpiresAt: 9999999999,
      }),
    });

    const result = await createCloudSession({
      baseUrl: 'https://api.example.com/',
      token: 'jwt-therapist',
      assignedPatientId: 'pt_1',
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.inviteCode).toBe('ABCD1234');
    }
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.example.com/sessions',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('joins a session with normalized uppercase invite code and surfaces HTTP errors', async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          idempotent: false,
          session: {
            id: 'sess_1',
            therapistId: 'th_1',
            patientId: 'pt_1',
            status: 'live',
            inviteCode: 'ABCD1234',
            inviteExpiresAt: 9999999999,
          },
        }),
      })
      .mockResolvedValueOnce({ ok: false, status: 403 });

    const okRes = await joinCloudSession({
      baseUrl: 'https://api.example.com',
      token: 'jwt-patient',
      sessionId: 'sess_1',
      inviteCode: ' abcd1234 ',
      fetchFn: mockFetch as unknown as typeof fetch,
    });
    expect(okRes.success).toBe(true);

    const errRes = await joinCloudSession({
      baseUrl: 'https://api.example.com',
      token: 'jwt-wrong',
      sessionId: 'sess_1',
      inviteCode: 'ABCD1234',
      fetchFn: mockFetch as unknown as typeof fetch,
    });
    expect(errRes).toEqual({ success: false, error: 'join_session_failed_403' });
  });
});
