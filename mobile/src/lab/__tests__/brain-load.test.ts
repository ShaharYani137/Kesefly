/** Chat brain load guard (engine/brain.ts, P-107): a failed read never saves over the stored brain. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const async = new Map<string, string>();
let readFailures = 0;
const writes: string[] = [];

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => {
      if (readFailures > 0) {
        readFailures -= 1;
        throw new Error('read failed');
      }
      return async.get(k) ?? null;
    },
    setItem: async (k: string, v: string) => {
      writes.push(k);
      async.set(k, v);
    },
    removeItem: async (k: string) => void async.delete(k),
    multiGet: async (ks: string[]) => ks.map((k) => [k, async.get(k) ?? null]),
    multiSet: async (kv: [string, string][]) => kv.forEach(([k, v]) => async.set(k, v)),
    multiRemove: async (ks: string[]) => ks.forEach((k) => async.delete(k)),
  },
}));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => {},
  deleteItemAsync: async () => {},
}));
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_a: string, v: string) => v.padEnd(16, '0'),
}));

const KEY = 'investapp/brain/v1';
const stored = () => JSON.parse(async.get(KEY) ?? 'null');
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('brain load guard', () => {
  beforeEach(() => {
    async.clear();
    writes.length = 0;
    readFailures = 0;
    vi.resetModules();
  });

  it('first launch: empty brain, and changes are saved', async () => {
    const b = await import('@/engine/brain');
    expect((await b.loadBrain()).questions).toBe(0);
    b.learnName('my name is Avi');
    await flush();
    expect(stored().name).toBe('Avi');
  });

  it('a failed read keeps the stored brain and replays edits after a good load', async () => {
    async.set(KEY, JSON.stringify({ questions: 50, name: 'Dana', tickers: { AAPL: 9 } }));
    const b = await import('@/engine/brain');
    readFailures = 3;
    expect((await b.loadBrain()).questions).toBe(0);
    b.learnQuestion({ tickers: ['NVDA'], topic: 'tax' });
    await flush();
    expect(writes).toEqual([]);
    expect(stored().questions).toBe(50);

    const loaded = await b.loadBrain();
    expect(loaded.questions).toBe(51);
    expect(loaded.name).toBe('Dana');
    expect(loaded.tickers).toEqual({ AAPL: 9, NVDA: 1 });
    await flush();
    expect(stored().questions).toBe(51);
  }, 10_000);

  it('a corrupt brain is copied aside, then saving is allowed', async () => {
    async.set(KEY, '{bad');
    const b = await import('@/engine/brain');
    expect((await b.loadBrain()).questions).toBe(0);
    expect(JSON.parse(async.get(`${KEY}.corrupt`) ?? '').raw).toBe('{bad');
    b.learnQuestion({ tickers: [], topic: null });
    await flush();
    expect(stored().questions).toBe(1);
  });

  it('edits made before an account switch are not replayed into the next account', async () => {
    const vault = await import('@/state/account-vault');
    const b = await import('@/engine/brain');
    await vault.openAccount('a@x.io');
    readFailures = 3;
    await b.loadBrain();
    b.learnQuestion({ tickers: ['A'], topic: null });
    await vault.parkAccount();
    async.set(KEY, JSON.stringify({ questions: 7 }));
    const loaded = await b.loadBrain();
    expect(loaded.questions).toBe(7);
    expect(loaded.tickers).toEqual({});
    await flush();
    expect(writes).not.toContain(KEY);
  }, 10_000);
});
