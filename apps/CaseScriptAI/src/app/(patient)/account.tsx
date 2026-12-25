import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiLoader } from '@/components/api-loader';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/stores/auth-store';
import { useConsentStore } from '@/stores/consent-store';

export default function AccountScreen() {
  const theme = useTheme();
  const session = useAuthStore((s) => s.session);
  const consents = useConsentStore((s) => s.consents);
  const load = useConsentStore((s) => s.load);
  const save = useConsentStore((s) => s.save);
  const lastError = useConsentStore((s) => s.lastError);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    void load(session.token);
  }, [session, load]);

  const onRecord = async (recordSessions: boolean) => {
    if (!session) return;
    setBusy(true);
    await save(session.token, { recordSessions });
    setBusy(false);
  };

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <ScrollView contentContainerStyle={styles.body}>
          <ThemedText type="headlineLgMobile">Account</ThemedText>
          <View style={styles.row}>
            <ThemedText type="bodyMd">Record Sessions</ThemedText>
            <Switch
              value={consents.recordSessions}
              onValueChange={(value) => {
                void onRecord(value);
              }}
              testID="account-record-sessions"
            />
          </View>
          <ThemedText type="bodyMd">
            HereForYou stores account and chat data in Mumbai. Traffic uses HTTPS. This is not
            end-to-end encryption, and Companion Chat is not therapy.
          </ThemedText>
          <ThemedText type="bodyMd">
            Only your current Therapist can read chats, summaries, notes, and the Patient Record.
            You will not see those summaries in the app.
          </ThemedText>
          <ThemedText type="bodyMd">
            Companion Chat replies and Therapist summaries are produced by hosted AI providers.
            Session audio is recorded only when recording is on.
          </ThemedText>
          <ApiLoader busy={busy} label="Saving…" />
          {lastError ? (
            <ThemedText type="labelSm" style={{ color: theme.statusFailedFg }}>
              {lastError}
            </ThemedText>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { padding: Spacing.four, gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
