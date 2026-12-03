import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthScreenShell } from '@/components/auth/auth-screen-shell';
import { AuthTextField } from '@/components/auth/auth-text-field';
import { GradientButton } from '@/components/gradient-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getCloudApiBaseUrl } from '@/services/cloud/cloud-config';
import { useCloudSessionStore } from '@/stores/cloud-session-store';
import { useLiveCallStore } from '@/stores/live-call-store';

export default function CloudTherapistScreen() {
  const theme = useTheme();
  const baseUrl = getCloudApiBaseUrl();
  const role = useCloudSessionStore((s) => s.role);
  const token = useCloudSessionStore((s) => s.token);
  const sessionId = useCloudSessionStore((s) => s.sessionId);
  const inviteCode = useCloudSessionStore((s) => s.inviteCode);
  const busy = useCloudSessionStore((s) => s.busy);
  const lastError = useCloudSessionStore((s) => s.lastError);
  const [userId, setUserId] = useState('therapist-1');

  const callError = useLiveCallStore((s) => s.lastError);
  const callBusy = useLiveCallStore((s) => s.phase === 'connecting');

  if (!baseUrl) {
    return (
      <AuthScreenShell title="Cloud test" subtitle="Set EXPO_PUBLIC_CLOUD_API_URL to enable cloud test mode.">
        <ThemedText type="labelSm" themeColor="textSecondary">Cloud API not configured.</ThemedText>
      </AuthScreenShell>
    );
  }

  const signedIn = role === 'therapist' && token;

  const onSignIn = async () => {
    await useCloudSessionStore.getState().signIn({ baseUrl, role: 'therapist', userId: userId.trim() });
  };

  const onCreate = async () => {
    await useCloudSessionStore.getState().createSession();
  };

  const onStartCall = async () => {
    if (!token || !sessionId) return;
    const ok = await useLiveCallStore
      .getState()
      .joinCall({ baseUrl, authToken: token, sessionId, role: 'therapist' });
    if (ok) router.push('/cloud/call');
  };

  return (
    <AuthScreenShell
      title="Therapist (cloud test)"
      subtitle="Dev sign-in, create a session, share the code, then start the call."
      footer={
        <GradientButton onPress={() => router.back()} testID="cloud-therapist-back">
          <ThemedText type="default" style={{ color: theme.onPrimary }}>Back</ThemedText>
        </GradientButton>
      }
    >
      {!signedIn ? (
        <>
          <AuthTextField
            label="Therapist user id"
            testID="cloud-therapist-user"
            value={userId}
            onChangeText={setUserId}
            autoCapitalize="none"
          />
          <GradientButton onPress={onSignIn} disabled={busy} testID="cloud-therapist-signin">
            <ThemedText type="default" style={{ color: theme.onPrimary }}>Sign in (dev)</ThemedText>
          </GradientButton>
        </>
      ) : (
        <>
          <ThemedText type="labelSm" themeColor="textSecondary">Signed in as {userId.trim()}</ThemedText>
          {!inviteCode ? (
            <GradientButton onPress={onCreate} disabled={busy} testID="cloud-therapist-create">
              <ThemedText type="default" style={{ color: theme.onPrimary }}>Create session</ThemedText>
            </GradientButton>
          ) : (
            <View style={[styles.codeBox, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="labelSm" themeColor="textSecondary">Invite code for patient</ThemedText>
              <ThemedText type="title" testID="cloud-invite-code">{inviteCode}</ThemedText>
            </View>
          )}
          {sessionId ? (
            <GradientButton onPress={onStartCall} disabled={callBusy} testID="cloud-therapist-start">
              <ThemedText type="default" style={{ color: theme.onPrimary }}>Start call</ThemedText>
            </GradientButton>
          ) : null}
        </>
      )}

      {lastError || callError ? (
        <ThemedText type="labelSm" style={{ color: theme.statusFailedFg }} testID="cloud-therapist-error">
          {lastError ?? callError}
        </ThemedText>
      ) : null}
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  codeBox: { padding: Spacing.three, borderRadius: 12, gap: Spacing.one, alignItems: 'center' },
});
