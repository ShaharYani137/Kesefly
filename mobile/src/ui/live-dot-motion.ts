/**
 * When the LiveDot pulse may run (P-248). Plain TypeScript so it can be unit-tested without React Native.
 *
 * The pulse is an endless Reanimated loop. Home stays mounted under NativeTabs, so without this the
 * loop would tick every frame on every tab and in the background for the whole session.
 */
export type LiveDotMotionInput = {
  /** The screen that shows the dot is the focused route (expo-router `useIsFocused`). */
  focused: boolean;
  /** React Native `AppState.currentState`. */
  appState: string | null | undefined;
  /** System Reduce Motion is on (Reanimated `useReducedMotion`). */
  reduceMotion: boolean;
};

export function shouldPulse({ focused, appState, reduceMotion }: LiveDotMotionInput): boolean {
  return focused && appState === 'active' && !reduceMotion;
}
