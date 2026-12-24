import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { LOCAL_ON_DEVICE_AI_ENABLED } from '@/constants/features';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function DeviceCheckScreen() {
  const theme = useTheme();
  if (!LOCAL_ON_DEVICE_AI_ENABLED) {
    return <Redirect href="/" />;
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={styles.body}>
        <ThemedText type="headlineLgMobile">Device check</ThemedText>
        <ThemedText type="bodyMd" themeColor="textSecondary">
          Checking this phone before local models download.
        </ThemedText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1, padding: Spacing.marginMobile, gap: Spacing.two },
});
