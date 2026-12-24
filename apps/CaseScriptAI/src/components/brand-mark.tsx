import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

type BrandMarkProps = {
  size?: number;
  showWordmark?: boolean;
};

export function BrandMark({ size = 36, showWordmark = true }: BrandMarkProps) {
  return (
    <View style={styles.row}>
      <Image
        source={require('@/assets/images/leaf-logo.png')}
        style={{ width: size, height: size }}
        contentFit="contain"
        accessibilityLabel="CaseScriptAI logo"
      />
      {showWordmark ? (
        <ThemedText type="headlineMd" themeColor="text">
          CaseScriptAI
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
