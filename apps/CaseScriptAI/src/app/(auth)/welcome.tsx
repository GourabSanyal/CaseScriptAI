import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiLoader } from '@/components/api-loader';
import { AuthScreenShell } from '@/components/auth/auth-screen-shell';
import { GradientButton } from '@/components/gradient-button';
import { SecondaryButton } from '@/components/secondary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWakeDemoApi } from '@/hooks/use-wake-demo-api';
import { getCloudApiBaseUrl } from '@/services/cloud/cloud-config';
import { useAuthStore } from '@/stores/auth-store';

export default function WelcomeScreen() {
  const theme = useTheme();
  const continueTherapistDemo = useAuthStore((s) => s.continueTherapistDemo);
  const { isWaking, isReady, error, retry } = useWakeDemoApi();

  const onTherapistDemo = () => {
    const result = continueTherapistDemo();
    if (result.success) router.replace('/(therapist)/today');
  };

  return (
    <AuthScreenShell
      title="Welcome"
      subtitle="Therapists sign in to run sessions. Patients join with an invite."
      footer={
        __DEV__ ? (
          <Pressable
            accessibilityRole="button"
            onPress={onTherapistDemo}
            testID="auth-welcome-therapist-demo"
          >
            <ThemedText type="linkPrimary" style={styles.center}>
              Continue as therapist (demo)
            </ThemedText>
          </Pressable>
        ) : null
      }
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
        onPress={() => router.push('/(auth)/therapist-login')}
        disabled={!isReady}
        testID="auth-welcome-therapist"
      >
        <ThemedText type="default" style={{ color: theme.onPrimary }}>
          I&apos;m a therapist
        </ThemedText>
      </GradientButton>

      <SecondaryButton
        onPress={() => router.push('/(auth)/patient-join')}
        disabled={!isReady}
        testID="auth-welcome-patient"
      >
        <ThemedText type="default">I have an invite</ThemedText>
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

      <View style={styles.hint}>
        <ThemedText type="labelSm" themeColor="textSecondary">
          Therapists sign in with Google. Patients still join with an invite code.
        </ThemedText>
      </View>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  hint: { marginTop: Spacing.two },
  center: { textAlign: 'center' },
  wake: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
