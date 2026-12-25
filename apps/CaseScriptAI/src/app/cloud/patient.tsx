import { router } from 'expo-router';
import { useState } from 'react';

import { ApiLoader } from '@/components/api-loader';
import { AuthScreenShell } from '@/components/auth/auth-screen-shell';
import { AuthTextField } from '@/components/auth/auth-text-field';
import { GradientButton } from '@/components/gradient-button';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { resolveCloudApiConfig } from '@/services/cloud/cloud-config';
import { useAuthStore } from '@/stores/auth-store';
import { useCloudSessionStore } from '@/stores/cloud-session-store';
import { useLiveCallStore } from '@/stores/live-call-store';

export default function CloudPatientScreen() {
  const theme = useTheme();
  const config = resolveCloudApiConfig();
  const role = useCloudSessionStore((s) => s.role);
  const token = useCloudSessionStore((s) => s.token);
  const busy = useCloudSessionStore((s) => s.busy);
  const lastError = useCloudSessionStore((s) => s.lastError);
  const [userId, setUserId] = useState('patient-1');
  const [inviteCode, setInviteCode] = useState('');
  const callError = useLiveCallStore((s) => s.lastError);
  const callBusy = useLiveCallStore((s) => s.phase === 'connecting');

  if (!config.ok) {
    return (
      <AuthScreenShell title="Cloud test" subtitle="Fix EXPO_PUBLIC_CLOUD_API_URL, then restart Expo.">
        <ThemedText type="labelSm" style={{ color: theme.statusFailedFg }} testID="cloud-config-error">
          {config.message}
        </ThemedText>
      </AuthScreenShell>
    );
  }
  const baseUrl = config.baseUrl;
  const signedIn = role === 'patient' && token;

  const onSignIn = async () => {
    const session = useAuthStore.getState().session;
    await useCloudSessionStore.getState().signIn({
      baseUrl,
      role: 'patient',
      userId: session?.userId ?? userId.trim(),
      token: session?.token ?? '',
    });
  };

  const onJoin = async () => {
    const redeemed = await useCloudSessionStore.getState().redeemInvite({ inviteCode });
    if (!redeemed) return;
    const { sessionId, token: authToken } = useCloudSessionStore.getState();
    if (!sessionId || !authToken) return;
    const ok = await useLiveCallStore
      .getState()
      .joinCall({ baseUrl, authToken, sessionId, role: 'patient' });
    if (ok) router.replace('/cloud/call');
  };

  return (
    <AuthScreenShell
      title="Patient (cloud test)"
      subtitle="Sign in (dev), then enter the code your therapist shared."
      footer={
        <GradientButton onPress={() => router.back()} testID="cloud-patient-back">
          <ThemedText type="default" style={{ color: theme.onPrimary }}>
            Back
          </ThemedText>
        </GradientButton>
      }
    >
      {!signedIn ? (
        <>
          <AuthTextField
            label="Patient user id"
            testID="cloud-patient-user"
            value={userId}
            onChangeText={setUserId}
            autoCapitalize="none"
          />
          <GradientButton onPress={onSignIn} disabled={busy} testID="cloud-patient-signin">
            <ThemedText type="default" style={{ color: theme.onPrimary }}>
              Sign in (dev)
            </ThemedText>
          </GradientButton>
        </>
      ) : (
        <>
          <AuthTextField
            label="Invite code"
            testID="cloud-patient-code"
            value={inviteCode}
            onChangeText={setInviteCode}
            autoCapitalize="characters"
            placeholder="8 characters"
          />
          <GradientButton
            onPress={onJoin}
            disabled={busy || callBusy || inviteCode.trim().length < 6}
            testID="cloud-patient-join"
          >
            <ThemedText type="default" style={{ color: theme.onPrimary }}>
              Join call
            </ThemedText>
          </GradientButton>
        </>
      )}

      <ApiLoader busy={busy || callBusy} label="Contacting cloud API…" testID="cloud-patient-loader" />

      {lastError || callError ? (
        <ThemedText type="labelSm" style={{ color: theme.statusFailedFg }} testID="cloud-patient-error">
          {lastError ?? callError}
        </ThemedText>
      ) : null}
    </AuthScreenShell>
  );
}
