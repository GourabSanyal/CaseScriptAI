import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiLoader } from '@/components/api-loader';
import { AuthScreenShell } from '@/components/auth/auth-screen-shell';
import { GradientButton } from '@/components/gradient-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/stores/auth-store';
import { useConsentStore } from '@/stores/consent-store';
import { homeHrefForRole } from '@/utils/home-href';

import type { ConsentState } from '@/services/consent-service';

const ROWS: { key: keyof ConsentState; label: string }[] = [
  { key: 'terms', label: 'I agree to the terms' },
  { key: 'shareChatSummary', label: 'Share Chat Summary with my Therapist' },
  { key: 'recordSessions', label: 'Record Sessions' },
];

export default function ConsentsScreen() {
  const theme = useTheme();
  const session = useAuthStore((s) => s.session);
  const save = useConsentStore((s) => s.save);
  const lastError = useConsentStore((s) => s.lastError);
  const [draft, setDraft] = useState<ConsentState>({
    terms: false,
    shareChatSummary: false,
    recordSessions: false,
  });
  const [busy, setBusy] = useState(false);

  const toggle = (key: keyof ConsentState) => {
    setDraft((current) => ({ ...current, [key]: !current[key] }));
  };

  const onContinue = async () => {
    if (!session || !draft.terms) return;
    setBusy(true);
    const saved = await save(session.token, draft);
    setBusy(false);
    if (!saved.success) return;
    router.replace(homeHrefForRole(session.role));
  };

  return (
    <AuthScreenShell
      title="Your choices"
      subtitle="Each choice is separate. You can change recording later."
    >
      {ROWS.map((row) => (
        <Pressable
          key={row.key}
          onPress={() => toggle(row.key)}
          style={styles.row}
          testID={`consent-${row.key}`}
        >
          <View
            style={[
              styles.box,
              {
                borderColor: theme.outline,
                backgroundColor: draft[row.key] ? theme.primary : theme.surface,
              },
            ]}
          />
          <ThemedText type="bodyMd">{row.label}</ThemedText>
        </Pressable>
      ))}
      <GradientButton
        onPress={() => {
          void onContinue();
        }}
        disabled={!draft.terms || busy}
        testID="consent-continue"
      >
        <ThemedText type="default" style={{ color: theme.onPrimary }}>
          Continue
        </ThemedText>
      </GradientButton>
      <ApiLoader busy={busy} label="Saving…" />
      {lastError ? (
        <ThemedText type="labelSm" style={{ color: theme.statusFailedFg }}>
          {lastError}
        </ThemedText>
      ) : null}
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, width: '100%' },
  box: { width: 22, height: 22, borderWidth: 1, borderRadius: 4 },
});
