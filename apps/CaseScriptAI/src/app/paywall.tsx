import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FadeIn } from '@/components/motion/fade-in';
import { GradientButton } from '@/components/gradient-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function PaywallScreen() {
  const theme = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <FadeIn style={styles.safe}>
        <View style={styles.body}>
          <ThemedText type="headlineLgMobile">Membership</ThemedText>
          <ThemedText type="bodyMd" themeColor="textSecondary">
            This feature needs an active plan. You can go back and continue from home.
          </ThemedText>
          <GradientButton onPress={() => router.back()} testID="paywall-back">
            <ThemedText type="default" style={{ color: theme.onPrimary }}>
              Back
            </ThemedText>
          </GradientButton>
        </View>
      </FadeIn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.marginMobile,
    paddingTop: Spacing.five,
    gap: Spacing.three,
  },
});
