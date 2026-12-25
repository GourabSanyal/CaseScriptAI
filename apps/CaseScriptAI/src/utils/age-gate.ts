export type AgeBand = 'under_13' | '13_17' | '18_plus';

export const nextHrefForAgeBand = (
  ageBand: AgeBand,
): '/(auth)/welcome' | '/(auth)/guardian' =>
  ageBand === '18_plus' ? '/(auth)/welcome' : '/(auth)/guardian';

export const chatDisabledForAge = (ageBand: AgeBand): boolean => ageBand === 'under_13';
