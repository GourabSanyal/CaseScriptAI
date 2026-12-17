import {
  describeCloudError,
  logCloudError,
  resolveCloudApiConfig,
} from '@/services/cloud/cloud-config';

describe('cloud env + error surfacing', () => {
  const original = process.env.EXPO_PUBLIC_CLOUD_API_URL;

  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_CLOUD_API_URL;
    else process.env.EXPO_PUBLIC_CLOUD_API_URL = original;
  });

  it('resolveCloudApiConfig rejects missing and non-http URLs', () => {
    delete process.env.EXPO_PUBLIC_CLOUD_API_URL;
    expect(resolveCloudApiConfig(process.env)).toEqual({
      ok: false,
      reason: 'missing',
      message: expect.stringContaining('EXPO_PUBLIC_CLOUD_API_URL'),
    });

    process.env.EXPO_PUBLIC_CLOUD_API_URL = 'not-a-url';
    const bad = resolveCloudApiConfig(process.env);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe('invalid');

    process.env.EXPO_PUBLIC_CLOUD_API_URL = 'https://cloud.example.com/';
    expect(resolveCloudApiConfig(process.env)).toEqual({
      ok: true,
      baseUrl: 'https://cloud.example.com',
    });
  });

  it('describeCloudError maps status codes to actionable UI copy (no PHI)', () => {
    expect(describeCloudError('network_error')).toMatch(/reach the cloud API/i);
    expect(describeCloudError('dev_login_failed_404')).toMatch(/ENABLE_DEV_LOGIN|dev login/i);
    expect(describeCloudError('realtime_token_failed_503')).toMatch(/LiveKit|recording/i);
    expect(describeCloudError('realtime_token_failed_401')).toMatch(/sign in|token/i);
    expect(describeCloudError('redeem_invite_failed_404')).toMatch(/invite/i);
    expect(describeCloudError('livekit_connect_failed')).toMatch(/LiveKit|connect/i);
    expect(describeCloudError('not_signed_in')).toMatch(/sign in/i);
  });

  it('logCloudError writes a terminal line without throwing', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    logCloudError('signIn', 'dev_login_failed_404');
    expect(spy).toHaveBeenCalledWith(
      expect.stringMatching(/\[cloud\].*dev_login_failed_404/),
    );
    spy.mockRestore();
  });
});
