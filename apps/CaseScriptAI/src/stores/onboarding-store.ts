import { create } from 'zustand';

import type { AgeBand } from '@/utils/age-gate';

type OnboardingStore = {
  ageBand: AgeBand | null;
  setAgeBand: (ageBand: AgeBand) => void;
  clear: () => void;
};

export const useOnboardingStore = create<OnboardingStore>((set) => ({
  ageBand: null,
  setAgeBand: (ageBand) => set({ ageBand }),
  clear: () => set({ ageBand: null }),
}));
