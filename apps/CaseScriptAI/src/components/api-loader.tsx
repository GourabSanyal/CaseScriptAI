import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { shouldShowApiLoader, type LoaderSurface } from '@/utils/api-loader';

type ApiLoaderProps = {
  busy: boolean;
  label?: string;
  testID?: string;
  surface?: LoaderSurface;
};

export function ApiLoader({
  busy,
  label = 'Please wait…',
  testID = 'api-loader',
  surface = 'api',
}: ApiLoaderProps) {
  const theme = useTheme();
  if (!shouldShowApiLoader(busy, surface)) return null;

  return (
    <View style={styles.wrap} testID={testID} accessibilityRole="progressbar">
      <ActivityIndicator color={theme.primary} />
      <ThemedText type="labelSm" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.two,
  },
});
