import type { UserRole } from '@/types/auth';

export const homeHrefForRole = (
  role: UserRole | null | undefined,
): '/(auth)/welcome' | '/(therapist)/today' | '/(patient)/home' => {
  if (role === 'therapist') return '/(therapist)/today';
  if (role === 'patient') return '/(patient)/home';
  return '/(auth)/welcome';
};
