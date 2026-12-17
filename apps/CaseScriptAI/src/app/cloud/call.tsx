import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientButton } from '@/components/gradient-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLiveRoom } from '@/hooks/cloud/use-live-room';
import { resolveCloudApiConfig } from '@/services/cloud/cloud-config';
import { useCloudSessionStore } from '@/stores/cloud-session-store';
import { useLiveCallStore } from '@/stores/live-call-store';

export default function CloudCallScreen() {
  const theme = useTheme();
  useLiveRoom();

  const role = useCloudSessionStore((s) => s.role);
  const phase = useLiveCallStore((s) => s.phase);
  const muted = useLiveCallStore((s) => s.muted);
  const videoEnabled = useLiveCallStore((s) => s.videoEnabled);
  const poorConnection = useLiveCallStore((s) => s.poorConnection);
  const audioObjectKey = useLiveCallStore((s) => s.audioObjectKey);
  const lastError = useLiveCallStore((s) => s.lastError);
  const toggleMute = useLiveCallStore((s) => s.toggleMute);
  const toggleVideo = useLiveCallStore((s) => s.toggleVideo);

  const isTherapist = role === 'therapist';
  const ended = phase === 'ended';

  const onEndOrLeave = async () => {
    const config = resolveCloudApiConfig();
    const authToken = useCloudSessionStore.getState().token;
    if (isTherapist && config.ok && authToken && !ended) {
      await useLiveCallStore.getState().endCall({ baseUrl: config.baseUrl, authToken });
      return;
    }
    useLiveCallStore.getState().reset();
    router.replace(isTherapist ? '/cloud/therapist' : '/cloud/patient');
  };

  const onDone = () => {
    useLiveCallStore.getState().reset();
    router.replace(isTherapist ? '/cloud/therapist' : '/cloud/patient');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.body}>
        <ThemedText type="title">Live session</ThemedText>
        <ThemedText type="labelSm" themeColor="textSecondary" testID="call-phase">
          Status: {phase} {videoEnabled ? '· Video on' : '· Audio only'}
        </ThemedText>

        {poorConnection ? (
          <View style={[styles.banner, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="labelSm" testID="call-poor-warning">
              Poor connection. Audio-only mode. Therapist backup is recording locally.
            </ThemedText>
          </View>
        ) : null}

        {ended ? (
          <View style={[styles.banner, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="labelSm" testID="call-saving">
              {audioObjectKey
                ? 'Saving recording… Your note will be generated after the recording is saved.'
                : 'Recording is incomplete. A backup upload is needed (not in UI v0).'}
            </ThemedText>
          </View>
        ) : null}

        {lastError ? (
          <ThemedText type="labelSm" style={{ color: theme.statusFailedFg }} testID="call-error">
            {lastError}
          </ThemedText>
        ) : null}

        {!ended ? (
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
              <ThemedText type="default">{videoEnabled ? 'Video off' : 'Video on'}</ThemedText>
            </Pressable>
          </View>
        ) : null}

        {!ended ? (
          <GradientButton onPress={onEndOrLeave} testID="call-end">
            <ThemedText type="default" style={{ color: theme.onPrimary }}>
              {isTherapist ? 'End call' : 'Leave call'}
            </ThemedText>
          </GradientButton>
        ) : (
          <GradientButton onPress={onDone} testID="call-done">
            <ThemedText type="default" style={{ color: theme.onPrimary }}>Back</ThemedText>
          </GradientButton>
        )}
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
