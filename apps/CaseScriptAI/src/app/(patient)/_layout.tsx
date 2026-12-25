import { Redirect, Stack } from 'expo-router';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuthStore } from '@/stores/auth-store';
import { homeHrefForRole } from '@/utils/home-href';

export default function PatientLayout() {
  const scheme = useColorScheme();
  const theme = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const session = useAuthStore((s) => s.session);
  const hasHydrated = useAuthStore((s) => s.hasHydrated);

  if (!hasHydrated) return null;
  if (!session) return <Redirect href="/(auth)/welcome" />;
  if (session.role !== 'patient' && session.role !== 'guardian') {
    return <Redirect href={homeHrefForRole(session.role)} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="home" />
      <Stack.Screen name="account" />
      <Stack.Screen name="waiting-room" />
    </Stack>
  );
}
