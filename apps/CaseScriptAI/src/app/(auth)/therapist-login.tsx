import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ApiLoader } from '@/components/api-loader';
import { AuthScreenShell } from '@/components/auth/auth-screen-shell';
import { GradientButton } from '@/components/gradient-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useGoogleSignIn } from '@/hooks/use-google-sign-in';
import { useTheme } from '@/hooks/use-theme';
import { saveProfile } from '@/services/profile-service';
import { useAuthStore } from '@/stores/auth-store';
import { homeHrefForRole } from '@/utils/home-href';

export default function TherapistLoginScreen() {
  const theme = useTheme();
  const lastError = useAuthStore((s) => s.lastError);
  const { signInWithGoogle, isBusy } = useGoogleSignIn();

  const onGoogle = async () => {
    const result = await signInWithGoogle();
    const session = useAuthStore.getState().session;
    if (!result.success || !session) return;
    const saved = await saveProfile({
      token: session.token,
      role: 'therapist',
      displayName: session.displayName,
    });
    if (!saved.success) {
      useAuthStore.getState().setLastError(saved.error);
      return;
    }
    useAuthStore.getState().establishSession({ ...session, role: 'therapist' });
    router.replace(homeHrefForRole('therapist'));
  };

  return (
    <AuthScreenShell
      title="Therapist sign in"
      subtitle="Continue with the Google account you use for your practice."
      footer={
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          testID="auth-therapist-back"
        >
          <ThemedText type="linkPrimary" style={styles.center}>
            Back
          </ThemedText>
        </Pressable>
      }
    >
      <GradientButton
        onPress={() => {
          void onGoogle();
        }}
        disabled={isBusy}
        testID="auth-therapist-google"
      >
        <ThemedText type="default" style={{ color: theme.onPrimary }}>
          Continue with Google
        </ThemedText>
      </GradientButton>
      <ApiLoader busy={isBusy} label="Signing in…" testID="auth-therapist-loader" />
      {lastError ? (
        <ThemedText
          type="labelSm"
          style={{ color: theme.statusFailedFg, marginTop: Spacing.two }}
          testID="auth-therapist-error"
        >
          {lastError}
        </ThemedText>
      ) : null}
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
});
