/**
 * P-118 QA: the gate a real store load leads to. A missing key (first launch) or a corrupt value
 * must still reach onboarding; only an unreadable key may show the load error.
 * `toLoadState` mirrors how state/use-persisted.ts maps a LoadResult: 'failed' sets loadFailed,
 * 'ok' and 'corrupt' clear it, and both set hydrated.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appGate, labGate, type LoadState } from '@/state/load-gate';
import { loadPersisted, type LoadResult } from '@/state/persisted';

const store = new Map<string, string>();
let readFailures = 0;

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => {
      if (readFailures > 0) {
        readFailures -= 1;
        throw new Error('read failed');
      }
      return store.get(k) ?? null;
    },
    setItem: async (k: string, v: string) => {
      store.set(k, v);
    },
  },
}));

const KEY = 'investapp/state/v1';
const noWait = { sleep: async () => {}, now: () => 1 };

type Saved = { onboarded?: boolean };
const toLoadState = (r: LoadResult<Saved>): LoadState => ({ hydrated: true, loadFailed: r.status === 'failed' });
const onboardedFrom = (r: LoadResult<Saved>) => (r.status === 'ok' && r.value?.onboarded) ?? false;

async function gateFor() {
  const r = await loadPersisted<Saved>(KEY, noWait);
  return appGate({ ...toLoadState(r), onboarded: onboardedFrom(r) });
}

describe('appGate after a real load', () => {
  beforeEach(() => {
    store.clear();
    readFailures = 0;
  });

  it('first launch (no key): onboarding, not the load error', async () => {
    expect(await gateFor()).toBe('onboarding');
  });

  it('empty saved string counts as a first launch', async () => {
    store.set(KEY, '');
    expect(await gateFor()).toBe('onboarding');
  });

  it('a read that fails once then works: the app, no load error', async () => {
    store.set(KEY, JSON.stringify({ onboarded: true }));
    readFailures = 1;
    expect(await gateFor()).toBe('app');
  });

  it('all reads fail: load error even though the real profile is onboarded', async () => {
    store.set(KEY, JSON.stringify({ onboarded: true }));
    readFailures = 3;
    expect(await gateFor()).toBe('loadError');
  });

  it('corrupt value: copied aside, then a fresh start (onboarding)', async () => {
    store.set(KEY, '{not json');
    expect(await gateFor()).toBe('onboarding');
  });

  it('Lab with no key: risk gate, not the load error', async () => {
    const r = await loadPersisted<{ accepted?: boolean }>('investapp/lab/v1', noWait);
    expect(labGate({ hydrated: true, loadFailed: r.status === 'failed', accepted: false })).toBe('riskGate');
  });
});
