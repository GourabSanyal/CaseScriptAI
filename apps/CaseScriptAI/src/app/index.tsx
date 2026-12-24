import { Redirect } from 'expo-router';

import { useAuthStore } from '@/stores/auth-store';

export default function LaunchGateScreen() {
  const session = useAuthStore((state) => state.session);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  if (!hasHydrated) {
    return null;
  }
  if (!session) {
    return <Redirect href="/(auth)/welcome" />;
  }
  if (session.role === 'patient') {
    return <Redirect href="/(patient)/waiting-room" />;
  }
  return <Redirect href="/cloud/therapist" />;
}
