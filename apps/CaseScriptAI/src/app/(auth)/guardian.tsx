import { router } from 'expo-router';

import { ApiLoader } from '@/components/api-loader';
import { AuthScreenShell } from '@/components/auth/auth-screen-shell';
import { GradientButton } from '@/components/gradient-button';
import { ThemedText } from '@/components/themed-text';
import { useGoogleSignIn } from '@/hooks/use-google-sign-in';
import { useTheme } from '@/hooks/use-theme';
import { saveProfile } from '@/services/profile-service';
import { useAuthStore } from '@/stores/auth-store';
import { useOnboardingStore } from '@/stores/onboarding-store';
import { chatDisabledForAge } from '@/utils/age-gate';

export default function GuardianScreen() {
  const theme = useTheme();
  const ageBand = useOnboardingStore((s) => s.ageBand);
  const { signInWithGoogle, isBusy } = useGoogleSignIn();
  const lastError = useAuthStore((s) => s.lastError);

  const onGoogle = async () => {
    const result = await signInWithGoogle();
    const session = useAuthStore.getState().session;
    if (!result.success || !session) return;
    const saved = await saveProfile({
      token: session.token,
      role: 'guardian',
      ageBand: ageBand ?? '13_17',
      displayName: session.displayName,
    });
    if (!saved.success) {
      useAuthStore.getState().setLastError(saved.error);
      return;
    }
    useAuthStore.getState().establishSession({ ...session, role: 'guardian' });
    router.replace('/(auth)/consents');
  };

  return (
    <AuthScreenShell
      title="A Guardian needs to continue"
      subtitle={
        ageBand && chatDisabledForAge(ageBand)
          ? 'A parent or guardian must set up this account. Companion Chat stays off for under-13s.'
          : 'A parent or guardian must create the account, consent, and pay.'
      }
    >
      <GradientButton
        onPress={() => {
          void onGoogle();
        }}
        disabled={isBusy}
        testID="guardian-google"
      >
        <ThemedText type="default" style={{ color: theme.onPrimary }}>
          Guardian continues with Google
        </ThemedText>
      </GradientButton>
      <ApiLoader busy={isBusy} label="Signing in…" />
      {lastError ? (
        <ThemedText type="labelSm" style={{ color: theme.statusFailedFg }}>
          {lastError}
        </ThemedText>
      ) : null}
    </AuthScreenShell>
  );
}
