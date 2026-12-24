import { shouldShowApiLoader } from '@/utils/api-loader';

describe('shouldShowApiLoader', () => {
  it('shows a loader while an API call is in flight', () => {
    expect(shouldShowApiLoader(true, 'api')).toBe(true);
  });

  it('hides the loader when the API call is idle', () => {
    expect(shouldShowApiLoader(false, 'api')).toBe(false);
  });

  it('never shows a loader on Companion Chat', () => {
    expect(shouldShowApiLoader(true, 'chat')).toBe(false);
    expect(shouldShowApiLoader(false, 'chat')).toBe(false);
  });
});
