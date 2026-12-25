import type { UserRole } from '@/types/auth';

export const homeHrefForRole = (
  role: UserRole | null | undefined,
): '/(auth)/welcome' | '/(therapist)/today' | '/(patient)/home' | '/(auth)/age-gate' => {
  if (role === 'therapist') return '/(therapist)/today';
  if (role === 'patient' || role === 'guardian') return '/(patient)/home';
  if (role === null) return '/(auth)/age-gate';
  return '/(auth)/welcome';
};
