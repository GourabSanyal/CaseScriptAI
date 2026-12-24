import { resolveMotionBudget } from '@/utils/motion-budget';

describe('resolveMotionBudget', () => {
  it('returns none when reduce motion is enabled', () => {
    expect(resolveMotionBudget(true)).toBe('none');
  });

  it('returns essential motion when reduce motion is off', () => {
    expect(resolveMotionBudget(false)).toBe('essential');
  });
});
