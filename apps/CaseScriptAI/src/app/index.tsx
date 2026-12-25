import { Redirect } from 'expo-router';

import { useAuthStore } from '@/stores/auth-store';
import { homeHrefForRole } from '@/utils/home-href';

export default function LaunchGateScreen() {
  const session = useAuthStore((state) => state.session);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  if (!hasHydrated) {
    return null;
  }
  return <Redirect href={homeHrefForRole(session ? session.role : undefined)} />;
}
