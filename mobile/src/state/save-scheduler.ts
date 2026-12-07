/**
 * Debounced saving of one store's state to its AsyncStorage key (used by state/use-persisted.ts).
 *
 * Writing on every change stringified the whole state each time (a Plan stepper tap or a Lab
 * settings keystroke rewrote about 1.6 MB). Now a change is written once the state has been quiet
 * for SAVE_QUIET_MS; `flush()` writes a pending change at once (app to background or inactive,
 * unmount, and before an account switch: see account-vault.ts `onBeforeSwitch`).
 *
 * The write rule of state/account-vault.ts still holds, checked when the write happens, not when
 * it is scheduled: only state loaded in the current account generation is written (`canSave`), and
 * nothing is written during a swap. So a pending write for one account can never land on the live
 * key after it belongs to another account, and nothing is written before a good load.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

import { canSave } from './account-vault';

/** DESIGN DECISION: write after 400 ms without changes (fast taps and typing make one write). */
export const SAVE_QUIET_MS = 400;

/**
 * The state to write. `loadedAt` is the account generation that state was loaded in, or -1 when it
 * is not a good load (not loaded yet, or the load failed).
 */
export type SaveSnapshot = { value: unknown; loadedAt: number };

export type SaveScheduler = {
  /** The state changed: write it after SAVE_QUIET_MS without further changes. */
  schedule(): void;
  /** Write a pending change now. Resolves when every write started so far has finished. */
  flush(): Promise<void>;
  /** Forget a pending change without writing it. */
  cancel(): void;
};

export function createSaveScheduler(
  key: string,
  snapshot: () => SaveSnapshot,
  quietMs: number = SAVE_QUIET_MS,
): SaveScheduler {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dirty = false;
  /** Writes run one after another, so an older state never lands after a newer one. */
  let chain: Promise<void> = Promise.resolve();

  const clear = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const writeNow = () => {
    clear();
    if (!dirty) return;
    const snap = snapshot();
    // Not a good load in this generation, or a swap is running: write nothing. The change stays
    // pending; it is written later only if the state on screen becomes writable (a good load).
    if (!canSave(snap.loadedAt)) return;
    let json: string;
    try {
      json = JSON.stringify(snap.value);
    } catch {
      return;
    }
    dirty = false;
    chain = chain.then(() =>
      AsyncStorage.setItem(key, json).catch(() => {
        // Not saved: keep it pending so the next change or flush tries again.
        dirty = true;
      }),
    );
  };

  return {
    schedule() {
      dirty = true;
      clear();
      timer = setTimeout(writeNow, quietMs);
    },
    flush() {
      writeNow();
      return chain;
    },
    cancel() {
      clear();
      dirty = false;
    },
  };
}

/**
 * Writes pending changes when the app goes to the background or becomes inactive (iOS: app
 * switcher, Control Center, a call), since the app may be closed from there without another
 * chance to save. Returns an unsubscribe function.
 */
export function flushWhenLeavingForeground(saver: Pick<SaveScheduler, 'flush'>): () => void {
  const sub = AppState.addEventListener('change', (st) => {
    if (st === 'background' || st === 'inactive') void saver.flush();
  });
  return () => sub.remove();
}
