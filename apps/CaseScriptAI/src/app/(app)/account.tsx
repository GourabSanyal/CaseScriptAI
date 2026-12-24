import { useClerk, useUser } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiLoader } from '@/components/api-loader';
import { AppHeader } from '@/components/app-header';
import { FadeIn } from '@/components/motion/fade-in';
import { GradientButton } from '@/components/gradient-button';
import { ThemedText } from '@/components/themed-text';
import { LOCAL_ON_DEVICE_AI_ENABLED } from '@/constants/features';
import { Layout, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/stores/auth-store';
import { useDeviceStore } from '@/stores/device-store';

export default function AccountScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const horizontalPad =
    width >= Layout.tabletBreakpoint ? Spacing.marginTablet : Spacing.marginMobile;
  const selection = useDeviceStore((state) => state.selection);
  const session = useAuthStore((state) => state.session);
  const signOutLocal = useAuthStore((state) => state.signOut);
  const { signOut } = useClerk();
  const { user } = useUser();
  const [signingOut, setSigningOut] = useState(false);

  const displayName =
    user?.fullName ||
    user?.primaryEmailAddress?.emailAddress ||
    session?.displayName ||
    'Therapist';

  const onSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      // Local clear still required if Clerk is already signed out.
    }
    signOutLocal();
    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <AppHeader horizontalPad={horizontalPad} />
      <FadeIn style={styles.safe}>
        <View style={[styles.body, { paddingHorizontal: horizontalPad }]}>
          <ThemedText type="headlineLgMobile">Account</ThemedText>
          <View
            style={[
              styles.card,
              { backgroundColor: theme.backgroundElement, borderColor: theme.outlineVariant },
            ]}
          >
            <ThemedText type="bodyMd">
              Signed in as {displayName} ({session?.role ?? 'therapist'})
            </ThemedText>
            {LOCAL_ON_DEVICE_AI_ENABLED ? (
              <ThemedText type="bodyMd" themeColor="textSecondary">
                {selection
                  ? `On-device model tier: ${selection.tier} (${selection.modelId})`
                  : 'Device tier not assessed yet.'}
              </ThemedText>
            ) : (
              <ThemedText type="bodyMd" themeColor="textSecondary">
                AI runs via external APIs — local model download is off.
              </ThemedText>
            )}
          </View>
          <GradientButton
            onPress={() => {
              void onSignOut();
            }}
            disabled={signingOut}
            testID="account-sign-out"
          >
            <ThemedText type="default" style={{ color: theme.onPrimary }}>
              Sign out
            </ThemedText>
          </GradientButton>
          <ApiLoader busy={signingOut} label="Signing out…" testID="account-sign-out-loader" />
        </View>
      </FadeIn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: {
    flex: 1,
    paddingTop: Spacing.four,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.two,
  },
});
