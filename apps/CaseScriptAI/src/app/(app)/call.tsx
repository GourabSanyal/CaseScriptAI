import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientButton } from '@/components/gradient-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLiveCallStore } from '@/stores/live-call-store';

export default function LiveCallScreen() {
  const theme = useTheme();
  const phase = useLiveCallStore((s) => s.phase);
  const muted = useLiveCallStore((s) => s.muted);
  const videoEnabled = useLiveCallStore((s) => s.videoEnabled);
  const poorConnection = useLiveCallStore((s) => s.poorConnection);
  const toggleMute = useLiveCallStore((s) => s.toggleMute);
  const toggleVideo = useLiveCallStore((s) => s.toggleVideo);
  const reset = useLiveCallStore((s) => s.reset);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.body}>
        <ThemedText type="title">Live Session</ThemedText>
        <ThemedText type="labelSm" themeColor="textSecondary" testID="call-phase">
          Status: {phase} {videoEnabled ? '· Video on' : '· Audio only'}
        </ThemedText>

        {poorConnection ? (
          <View style={[styles.banner, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="labelSm" testID="call-poor-warning">
              Poor connection — switched to audio-only. Local backup active.
            </ThemedText>
          </View>
        ) : null}

        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={toggleMute}
            style={[styles.control, { backgroundColor: theme.backgroundElement }]}
            testID="call-mute"
          >
            <ThemedText type="default">{muted ? 'Unmute' : 'Mute'}</ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={toggleVideo}
            style={[styles.control, { backgroundColor: theme.backgroundElement }]}
            testID="call-video"
          >
            <ThemedText type="default">{videoEnabled ? 'Video Off' : 'Video On'}</ThemedText>
          </Pressable>
        </View>

        <GradientButton onPress={reset} testID="call-end">
          <ThemedText type="default" style={{ color: theme.onPrimary }}>
            End Call
          </ThemedText>
        </GradientButton>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1, padding: Spacing.four, gap: Spacing.four },
  banner: { padding: Spacing.three, borderRadius: 10 },
  row: { flexDirection: 'row', gap: Spacing.three },
  control: { flex: 1, padding: Spacing.three, borderRadius: 10, alignItems: 'center' },
});
