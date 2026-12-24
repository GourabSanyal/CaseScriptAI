import type { MotionBudget } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { resolveMotionBudget } from '@/utils/motion-budget';

export const useMotionBudget = (): MotionBudget => {
  const reduceMotion = useReducedMotion();
  return resolveMotionBudget(reduceMotion);
};
