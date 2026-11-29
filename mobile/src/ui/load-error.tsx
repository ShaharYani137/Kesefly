/**
 * Full-screen state shown while a store's saved data could not be read (`loadFailed`, see
 * state/use-persisted.ts and state/load-gate.ts). It takes the place of the screens that would
 * otherwise act on defaults (onboarding, the Lab risk gate). "Try again" runs the store's retry;
 * the store also tries again each time the app comes back to the foreground.
 */
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApp } from '@/state/app-store';
import { Button, Icon, Txt } from '@/ui/components';
import { Metrics, useTokens } from '@/ui/theme';

export function LoadErrorScreen({ onRetry }: { onRetry: () => Promise<void> }) {
  const { s, isRTL } = useApp();
  const { colors } = useTokens();
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const retry = () => {
    if (busy) return;
    setBusy(true);
    onRetry()
      .catch(() => {})
      .finally(() => {
        if (mounted.current) setBusy(false);
      });
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, direction: isRTL ? 'rtl' : 'ltr' }}>
      <View style={{ flex: 1, justifyContent: 'center', padding: Metrics.margin, gap: Metrics.gap }}>
        <View accessibilityRole="alert" style={{ alignItems: 'center', gap: 12 }}>
          <Icon sf="exclamationmark.triangle.fill" md="warning" size={40} color={colors.warning} />
          <Txt variant="title" center accessibilityRole="header">
            {s.loadError.title}
          </Txt>
          <Txt variant="body" color="textSecondary" center>
            {s.loadError.body}
          </Txt>
        </View>
        <Button kind="tonal" label={busy ? s.loadError.retrying : s.loadError.retry} disabled={busy} onPress={retry} />
      </View>
    </SafeAreaView>
  );
}
