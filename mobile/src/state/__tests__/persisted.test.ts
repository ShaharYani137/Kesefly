/** Safe store loading (state/persisted.ts) with an in-memory AsyncStorage mock that can fail. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { corruptKey, editsFor, loadPersisted, replayEdits, type TaggedEdit } from '@/state/persisted';

const store = new Map<string, string>();
let readFailures = 0;
let writeFails = false;
const reads: string[] = [];

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => {
      reads.push(k);
      if (readFailures > 0) {
        readFailures -= 1;
        throw new Error('read failed');
      }
      return store.get(k) ?? null;
    },
    setItem: async (k: string, v: string) => {
      if (writeFails) throw new Error('write failed');
      store.set(k, v);
    },
  },
}));

const KEY = 'investapp/test/v1';
const noWait = { sleep: async () => {}, now: () => 1234 };

describe('loadPersisted', () => {
  beforeEach(() => {
    store.clear();
    reads.length = 0;
    readFailures = 0;
    writeFails = false;
  });

  it('returns the saved object', async () => {
    store.set(KEY, JSON.stringify({ holdings: [1] }));
    expect(await loadPersisted(KEY, noWait)).toEqual({ status: 'ok', value: { holdings: [1] } });
  });

  it('returns null when nothing is saved', async () => {
    expect(await loadPersisted(KEY, noWait)).toEqual({ status: 'ok', value: null });
  });

  it('retries a failed read, 3 attempts by default', async () => {
    store.set(KEY, JSON.stringify({ a: 1 }));
    readFailures = 2;
    const waits: number[] = [];
    const res = await loadPersisted(KEY, { sleep: async (ms) => void waits.push(ms) });
    expect(res).toEqual({ status: 'ok', value: { a: 1 } });
    expect(reads).toHaveLength(3);
    expect(waits).toEqual([300, 1000]);
  });

  it('reports failed after the retries and leaves the stored value alone', async () => {
    store.set(KEY, '{"a":1}');
    readFailures = 3;
    expect(await loadPersisted(KEY, noWait)).toEqual({ status: 'failed' });
    expect(reads).toHaveLength(3);
    expect(store.get(KEY)).toBe('{"a":1}');
    expect(store.has(corruptKey(KEY))).toBe(false);
  });

  it('reads once with no delays', async () => {
    readFailures = 5;
    expect(await loadPersisted(KEY, { ...noWait, delays: [] })).toEqual({ status: 'failed' });
    expect(reads).toHaveLength(1);
  });

  it('keeps a copy of invalid JSON and reports corrupt', async () => {
    store.set(KEY, '{"holdings": [');
    expect(await loadPersisted(KEY, noWait)).toEqual({ status: 'corrupt' });
    expect(JSON.parse(store.get(corruptKey(KEY)) ?? '')).toEqual({ at: 1234, raw: '{"holdings": [' });
    // The original stays until the caller saves over it.
    expect(store.get(KEY)).toBe('{"holdings": [');
  });

  it('treats JSON that is not an object as corrupt', async () => {
    for (const raw of ['null', '42', '"x"', '[1,2]']) {
      store.set(KEY, raw);
      expect(await loadPersisted(KEY, noWait)).toEqual({ status: 'corrupt' });
    }
  });

  it('keeps only the newest corrupt copy per key', async () => {
    store.set(KEY, 'bad-1');
    await loadPersisted(KEY, noWait);
    store.set(KEY, 'bad-2');
    await loadPersisted(KEY, noWait);
    expect([...store.keys()].filter((k) => k.startsWith(`${KEY}.corrupt`))).toEqual([corruptKey(KEY)]);
    expect(JSON.parse(store.get(corruptKey(KEY)) ?? '').raw).toBe('bad-2');
  });

  it('reports failed when the corrupt copy cannot be written', async () => {
    store.set(KEY, 'not json');
    writeFails = true;
    expect(await loadPersisted(KEY, noWait)).toEqual({ status: 'failed' });
  });
});

describe('replayEdits', () => {
  it('applies edits made before the load on top of the loaded state, in order', () => {
    type S = { holdings: string[]; lang: string };
    const edits = [(s: S) => ({ ...s, holdings: [...s.holdings, 'NVDA'] }), (s: S) => ({ ...s, lang: 'he' })];
    expect(replayEdits(edits, { holdings: ['AAPL'], lang: 'en' })).toEqual({ holdings: ['AAPL', 'NVDA'], lang: 'he' });
  });

  it('returns the loaded state when there are no edits', () => {
    const base = { a: 1 };
    expect(replayEdits([], base)).toBe(base);
  });
});

describe('editsFor', () => {
  type S = { holdings: string[] };
  const add = (sym: string) => (s: S) => ({ ...s, holdings: [...s.holdings, sym] });

  it('keeps only edits made on the data of the generation being loaded', () => {
    // A-on-screen edit (gen 0) made after the switch started, then edits on B's data (gen 1).
    const edits: TaggedEdit<S>[] = [
      { gen: 0, fn: add('A-ONLY') },
      { gen: 1, fn: add('B1') },
      { gen: 1, fn: add('B2') },
    ];
    expect(replayEdits(editsFor(edits, 1), { holdings: ['B'] })).toEqual({ holdings: ['B', 'B1', 'B2'] });
  });

  it('drops everything when no edit belongs to the loaded generation', () => {
    expect(editsFor<S>([{ gen: 2, fn: add('X') }], 3)).toEqual([]);
  });
});
