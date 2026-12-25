import { chatDisabledForAge, nextHrefForAgeBand } from '@/utils/age-gate';

describe('age gate routing', () => {
  it('sends 18+ to Google sign-in', () => {
    expect(nextHrefForAgeBand('18_plus')).toBe('/(auth)/welcome');
  });

  it('sends under 18 to the Guardian screen', () => {
    expect(nextHrefForAgeBand('13_17')).toBe('/(auth)/guardian');
    expect(nextHrefForAgeBand('under_13')).toBe('/(auth)/guardian');
  });

  it('disables Companion Chat for under 13', () => {
    expect(chatDisabledForAge('under_13')).toBe(true);
    expect(chatDisabledForAge('13_17')).toBe(false);
    expect(chatDisabledForAge('18_plus')).toBe(false);
  });
});
