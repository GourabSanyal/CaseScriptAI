import type { MotionBudget } from '@/constants/motion';

/** Resolve how much UI motion to run. Prefer short fades; never ambient loops by default. */
export const resolveMotionBudget = (reduceMotion: boolean): MotionBudget => {
  if (reduceMotion) return 'none';
  return 'essential';
};
