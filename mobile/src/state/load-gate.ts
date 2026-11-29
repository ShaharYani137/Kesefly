/**
 * What a screen may show, given a store's load state (state/use-persisted.ts).
 *
 * While a store's saved data could not be read (`loadFailed`), its in-memory state holds defaults
 * (`onboarded: false`, `eventAlerts: false`, Lab risk gate not accepted). Screens and effects
 * must not treat those defaults as the user's real choices: no onboarding, no risk gate, and no
 * side effects built on settings. They show the load-error state instead, until a good load.
 */

export type LoadState = { hydrated: boolean; loadFailed: boolean };

/** True only after a good load: settings in memory are the user's own. */
export const loadedOk = ({ hydrated, loadFailed }: LoadState): boolean => hydrated && !loadFailed;

export type AppGate =
  /** Still loading: keep the splash. */
  | 'wait'
  /** Saved data could not be read: show "Couldn't load your data" with Try again. */
  | 'loadError'
  /** Good load and no profile yet: first launch. */
  | 'onboarding'
  | 'app';

export function appGate(st: LoadState & { onboarded: boolean }): AppGate {
  if (!st.hydrated) return 'wait';
  if (st.loadFailed) return 'loadError';
  return st.onboarded ? 'app' : 'onboarding';
}

export type LabGate = 'wait' | 'loadError' | 'riskGate' | 'lab';

export function labGate(st: LoadState & { accepted: boolean }): LabGate {
  if (!st.hydrated) return 'wait';
  if (st.loadFailed) return 'loadError';
  return st.accepted ? 'lab' : 'riskGate';
}
