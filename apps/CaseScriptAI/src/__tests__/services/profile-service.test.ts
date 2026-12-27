import { saveProfile } from '@/services/profile-service';

describe('saveProfile', () => {
  const original = process.env.EXPO_PUBLIC_CLOUD_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_CLOUD_API_URL = 'https://cloud.example.com';
  });

  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_CLOUD_API_URL;
    else process.env.EXPO_PUBLIC_CLOUD_API_URL = original;
  });

  it('explains a locked role in plain words', async () => {
    const fetchFn = jest.fn().mockResolvedValue({ ok: false, status: 409 });
    const result = await saveProfile({ token: 't', role: 'patient', ageBand: '18_plus', fetchFn });
    expect(result).toEqual({
      success: false,
      error: 'This Google account is already registered with a different role.',
    });
  });
});
