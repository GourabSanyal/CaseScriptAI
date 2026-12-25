import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiLoader } from '@/components/api-loader';
import { AuthScreenShell } from '@/components/auth/auth-screen-shell';
import { GradientButton } from '@/components/gradient-button';
import { SecondaryButton } from '@/components/secondary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useGoogleSignIn } from '@/hooks/use-google-sign-in';
import { useTheme } from '@/hooks/use-theme';
import { useWakeDemoApi } from '@/hooks/use-wake-demo-api';
import { getCloudApiBaseUrl } from '@/services/cloud/cloud-config';
import { saveProfile } from '@/services/profile-service';
import { useAuthStore } from '@/stores/auth-store';
import { useOnboardingStore } from '@/stores/onboarding-store';

export default function WelcomeScreen() {
  const theme = useTheme();
  const lastError = useAuthStore((s) => s.lastError);
  const { signInWithGoogle, isBusy } = useGoogleSignIn();
  const { isWaking, isReady, error, retry } = useWakeDemoApi();

  const onGoogle = async () => {
    const result = await signInWithGoogle();
    const session = useAuthStore.getState().session;
    if (!result.success || !session) return;
    const ageBand = useOnboardingStore.getState().ageBand ?? '18_plus';
    const saved = await saveProfile({
      token: session.token,
      role: 'patient',
      ageBand,
      displayName: session.displayName,
    });
    if (!saved.success) {
      useAuthStore.getState().setLastError(saved.error);
      return;
    }
    useAuthStore.getState().establishSession({ ...session, role: 'patient' });
    router.replace('/(auth)/consents');
  };

  return (
    <AuthScreenShell
      title="Welcome"
      subtitle="Sign in with Google. Therapists use the same Google flow."
    >
      <ApiLoader busy={isWaking} label="Waking cloud API (~1 min)…" testID="auth-welcome-waking" />
      {error ? (
        <View style={styles.wake}>
          <ThemedText
            type="labelSm"
            style={{ color: theme.statusFailedFg }}
            testID="auth-welcome-wake-error"
          >
            {error}
          </ThemedText>
          <Pressable accessibilityRole="button" onPress={retry} testID="auth-welcome-wake-retry">
            <ThemedText type="linkPrimary">Retry</ThemedText>
          </Pressable>
        </View>
      ) : null}

      <GradientButton
        onPress={() => {
          void onGoogle();
        }}
        disabled={!isReady || isBusy}
        testID="auth-welcome-google"
      >
        <ThemedText type="default" style={{ color: theme.onPrimary }}>
          Continue with Google
        </ThemedText>
      </GradientButton>

      <SecondaryButton
        onPress={() => router.push('/(auth)/age-gate')}
        disabled={!isReady}
        testID="auth-welcome-age"
      >
        <ThemedText type="default">I need support</ThemedText>
      </SecondaryButton>

      <SecondaryButton
        onPress={() => router.push('/(auth)/therapist-login')}
        disabled={!isReady}
        testID="auth-welcome-therapist"
      >
        <ThemedText type="default">I&apos;m a therapist</ThemedText>
      </SecondaryButton>

      {getCloudApiBaseUrl() ? (
        <View style={styles.hint}>
          <Pressable onPress={() => router.push('/cloud/therapist')} testID="cloud-entry-therapist">
            <ThemedText type="linkPrimary">Cloud test: therapist</ThemedText>
          </Pressable>
          <Pressable onPress={() => router.push('/cloud/patient')} testID="cloud-entry-patient">
            <ThemedText type="linkPrimary">Cloud test: patient</ThemedText>
          </Pressable>
        </View>
      ) : null}

      <ApiLoader busy={isBusy} label="Signing in…" testID="auth-welcome-loader" />
      {lastError ? (
        <ThemedText type="labelSm" style={{ color: theme.statusFailedFg }} testID="auth-welcome-error">
          {lastError}
        </ThemedText>
      ) : null}
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  hint: { marginTop: Spacing.two },
  wake: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
