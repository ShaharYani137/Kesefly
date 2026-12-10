/**
 * Asks before leaving an editor with unsaved changes (P-253). Covers every way out of the
 * screen: the header Back button, the iOS edge swipe and the Android Back button/gesture.
 * Built on expo-router's usePreventRemove (SDK 58): while it is on, the native stack blocks the
 * iOS swipe (preventNativeDismiss) and the pop is reported back here instead of happening.
 *
 * The dialog is the app's themed one (ui/dialog.tsx, RTL-aware): "Keep editing" (cancel) and
 * "Discard changes" (destructive), like the system alert in Apple HIG alerts.md.
 *
 *   const allowLeave = useDiscardGuard(dirty);
 *   // Save / Remove: call allowLeave() right before router.back(), so they are not blocked.
 */
import { usePreventRemove } from 'expo-router';
import { useCallback, useState } from 'react';

import { useApp } from '@/state/app-store';
import { alertDir } from '@/ui/bidi';

export function useDiscardGuard(dirty: boolean): () => void {
  const { s, isRTL } = useApp();
  // Set once the user saved, removed or chose Discard: the screen is on its way out.
  const [released, setReleased] = useState(false);
  const disable = usePreventRemove(dirty && !released, ({ repeat }) => {
    alertDir(isRTL, s.discard.title, s.discard.body, [
      { text: s.discard.keep, style: 'cancel' },
      {
        text: s.discard.discard,
        style: 'destructive',
        onPress: () => {
          setReleased(true);
          repeat();
        },
      },
    ]);
  });
  // Same pattern as `repeat`: turn prevention off, then navigate in the same handler.
  return useCallback(() => {
    setReleased(true);
    disable();
  }, [disable]);
}
