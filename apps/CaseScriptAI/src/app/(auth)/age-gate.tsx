import { router } from 'expo-router';

import { AuthScreenShell } from '@/components/auth/auth-screen-shell';
import { GradientButton } from '@/components/gradient-button';
import { SecondaryButton } from '@/components/secondary-button';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useOnboardingStore } from '@/stores/onboarding-store';
import { nextHrefForAgeBand, type AgeBand } from '@/utils/age-gate';

export default function AgeGateScreen() {
  const theme = useTheme();
  const setAgeBand = useOnboardingStore((s) => s.setAgeBand);

  const choose = (ageBand: AgeBand) => {
    setAgeBand(ageBand);
    router.replace(nextHrefForAgeBand(ageBand));
  };

  return (
    <AuthScreenShell title="How old are you?" subtitle="This decides whether a Guardian needs to set up the account.">
      <GradientButton onPress={() => choose('18_plus')} testID="age-18-plus">
        <ThemedText type="default" style={{ color: theme.onPrimary }}>
          18 or older
        </ThemedText>
      </GradientButton>
      <SecondaryButton onPress={() => choose('13_17')} testID="age-13-17">
        <ThemedText type="default">13 to 17</ThemedText>
      </SecondaryButton>
      <SecondaryButton onPress={() => choose('under_13')} testID="age-under-13">
        <ThemedText type="default">Under 13</ThemedText>
      </SecondaryButton>
    </AuthScreenShell>
  );
}
