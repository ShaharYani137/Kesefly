/**
 * One store's state, loaded from and saved to its AsyncStorage key with the failure rules of
 * state/persisted.ts:
 *   - no save until a good load in the current account generation (state/account-vault.ts);
 *   - after the read retries fail, `loadFailed` is true, the app works on in memory, and loading
 *     is tried again each time the app comes back to the foreground;
 *   - edits made before a good load are replayed on top of the loaded data, then saved.
 *     DESIGN DECISION: if the app is closed while the load is still failing, those edits are lost
 *     rather than written over data that could not be read.
 * Saving is debounced (state/save-scheduler.ts): a change is written after SAVE_QUIET_MS without
 * further changes, and at once when the app goes to the background or inactive, when the store
 * unmounts, and before an account switch (account-vault.ts `onBeforeSwitch`), so the previous
 * account's last changes are kept under its own data. After the switch a write still pending for
 * the previous account's state is dropped (it can no longer pass `canSave` anyway).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { generation, onAccountSwitch, onBeforeSwitch } from './account-vault';
import { editsFor, loadPersisted, replayEdits, type TaggedEdit } from './persisted';
import { createSaveScheduler, flushWhenLeavingForeground, type SaveScheduler } from './save-scheduler';

type Edit<T> = (s: T) => T;

export type PersistedOptions<T extends object> = {
  /** First state, before anything is loaded. */
  initial: () => T;
  /** Defaults to load onto (gets the state on screen, e.g. to keep the language). */
  fresh: (prev: T) => T;
  /** Builds the full state from the saved value. */
  merge: (saved: Partial<T>, prev: T) => T;
  /** Runs when a load starts (fromScratch: after an account switch). */
  onLoadStart?: (fromScratch: boolean) => void;
};

/** Pass stable functions (module level or useCallback). */
export function usePersisted<T extends object>(key: string, { initial, fresh, merge, onLoadStart }: PersistedOptions<T>) {
  const [hydrated, setHydrated] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [state, setState] = useState<T>(initial);
  /** Account-vault generation the state was loaded in (see state/account-vault.ts). */
  const loadedAt = useRef(-1);
  /** Edits since the last good load; null once loaded (nothing to replay). */
  const pending = useRef<TaggedEdit<T>[] | null>([]);
  /**
   * Generation of the data on screen. After an account switch it stays the old one until the new
   * account's data is applied, so edits made on the old data are not replayed into the new one.
   */
  const screenGen = useRef(generation());
  /** Only the newest load may apply its result. */
  const seq = useRef(0);
  /** Latest state, for building the loaded state outside a state updater. */
  const current = useRef(state);
  /**
   * Generation the state in `current` was loaded in, or -1 if it is not a good load. Set together
   * with `current` when a render commits, so a save never pairs a new `loadedAt` with state that
   * is still the old (default or previous account's) data.
   */
  const currentLoadedAt = useRef(-1);
  /** The one save scheduler of this store, created on first use (in an effect or callback only). */
  const saverRef = useRef<SaveScheduler | null>(null);
  const getSaver = useCallback(() => {
    if (saverRef.current === null) {
      saverRef.current = createSaveScheduler(key, () => ({
        value: current.current,
        loadedAt: currentLoadedAt.current,
      }));
    }
    return saverRef.current;
  }, [key]);

  const update = useCallback((fn: Edit<T>) => {
    pending.current?.push({ gen: screenGen.current, fn });
    setState(fn);
  }, []);

  const load = useCallback(
    (fromScratch: boolean) => {
      const at = generation();
      const mine = ++seq.current;
      // The previous account's changes were written before the switch (onBeforeSwitch).
      if (fromScratch) getSaver().cancel();
      // Edits from before an account switch belong to the previous account.
      if (fromScratch || !pending.current) pending.current = [];
      onLoadStart?.(fromScratch);
      const fail = () => {
        loadedAt.current = -1;
        if (fromScratch) {
          const edits = editsFor(pending.current ?? [], at);
          pending.current = edits.map((fn) => ({ gen: at, fn }));
          screenGen.current = at;
          setState(() => replayEdits(edits, fresh(current.current)));
        }
        setLoadFailed(true);
        setHydrated(true);
      };
      loadPersisted<T>(key)
        .then((res) => {
          if (mine !== seq.current) return;
          if (res.status === 'failed') return fail();
          // Built outside the state updater so a throw here cannot break rendering.
          const base = res.status === 'ok' && res.value ? merge(res.value, current.current) : fresh(current.current);
          const edits = editsFor(pending.current ?? [], at);
          pending.current = null;
          screenGen.current = at;
          setState(() => replayEdits(edits, base));
          loadedAt.current = at;
          setLoadFailed(false);
          setHydrated(true);
        })
        .catch(() => {
          // Saved value has an unexpected shape: same as unreadable, never save over it.
          if (mine === seq.current) fail();
        });
    },
    [key, fresh, merge, onLoadStart, getSaver],
  );

  useEffect(() => {
    load(false);
    return onAccountSwitch(() => load(true));
  }, [load]);

  // Try again when the user comes back to the app.
  useEffect(() => {
    if (!loadFailed) return;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') load(false);
    });
    return () => sub.remove();
  }, [loadFailed, load]);

  useEffect(() => {
    current.current = state;
    currentLoadedAt.current = hydrated ? loadedAt.current : -1;
    if (hydrated) getSaver().schedule();
  }, [state, hydrated, getSaver]);

  // Write pending changes before an account switch, when the app leaves the foreground, and on unmount.
  useEffect(() => onBeforeSwitch(() => getSaver().flush()), [getSaver]);
  useEffect(() => {
    const saver = getSaver();
    const stop = flushWhenLeavingForeground(saver);
    return () => {
      stop();
      void saver.flush();
    };
  }, [getSaver]);

  return { state, update, hydrated, loadFailed };
}
