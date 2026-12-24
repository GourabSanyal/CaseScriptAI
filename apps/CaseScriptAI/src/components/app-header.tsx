import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type AppHeaderProps = {
  horizontalPad: number;
  rightIcon?: keyof typeof MaterialIcons.glyphMap;
  onMenuPress?: () => void;
  onRightPress?: () => void;
  showMenu?: boolean;
};

export function AppHeader({
  horizontalPad,
  rightIcon,
  onRightPress,
}: AppHeaderProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.header,
        {
          paddingHorizontal: horizontalPad,
          backgroundColor: theme.background,
        },
      ]}
    >
      <BrandMark size={28} />
      {rightIcon ? (
        <Pressable
          accessibilityLabel="Header action"
          accessibilityRole="button"
          disabled={!onRightPress}
          hitSlop={8}
          onPress={onRightPress}
          style={styles.iconHit}
        >
          <MaterialIcons name={rightIcon} size={24} color={theme.textSecondary} />
        </Pressable>
      ) : (
        <View style={styles.iconHit} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconHit: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.one,
  },
});
