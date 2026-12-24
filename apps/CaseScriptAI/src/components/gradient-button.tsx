import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type GradientButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  height?: number;
};

export function GradientButton({
  children,
  style,
  height = 56,
  disabled,
  ...rest
}: GradientButtonProps) {
  const theme = useTheme();

  return (
    <Pressable disabled={disabled} style={[styles.pressable, style]} {...rest}>
      {({ pressed }) => {
        const active = pressed && !disabled;
        return (
          <View
            style={[
              styles.face,
              {
                height,
                backgroundColor: theme.primary,
                opacity: disabled ? 0.45 : active ? 0.8 : 1,
              },
            ]}
          >
            <View style={styles.content}>{children}</View>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    width: '100%',
    alignSelf: 'center',
  },
  face: {
    width: '100%',
    borderRadius: Radius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
});
