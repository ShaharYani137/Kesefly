/** Widget wipe on sign-out / account switch (widget/wipe.ts), with storage and native mocks. */
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const async = new Map<string, string>();
const group = new Map<string, string>();
const native = { os: 'ios', locale: 'en', reloads: 0, refreshes: 0 };

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => async.get(k) ?? null,
    setItem: async (k: string, v: string) => void async.set(k, v),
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
  digestStringAsync: async (_a: string, v: string) => createHash('sha256').update(v).digest('hex'),
}));
vi.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: native.locale }] }));
vi.mock('expo-constants', () => ({ default: { expoConfig: { extra: {} } } }));
vi.mock('react-native', () => ({
  Platform: {
    get OS() {
      return native.os;
    },
  },
}));
vi.mock('@bacons/apple-targets', () => ({
  ExtensionStorage: class {
    static reloadWidget() {
      native.reloads++;
    }
    set(k: string, v: string) {
      group.set(k, v);
    }
    get(k: string) {
      return group.get(k) ?? null;
    }
    remove(k: string) {
      group.delete(k);
    }
  },
}));
vi.mock('@/state/app-store', () => ({ STORAGE_KEY: 'investapp/state/v1' }));
vi.mock('@/widget/task', () => ({
  refreshWidget: async () => {
    native.refreshes++;
  },
}));

const STATE = 'investapp/state/v1';
const CACHE = 'investapp/widget-cache/v1';
const IOS = 'kesefly.widget';

/** Account A signed in, with holdings, a widget quote cache and an iOS payload showing its shares. */
async function signedInA(lang: 'he' | 'en' | null) {
  const v = await import('@/state/account-vault');
  await import('@/widget/wipe');
  async.set(STATE, JSON.stringify({ lang: 'he', holdings: [{ symbol: 'AAPL', shares: 10, buyPrice: 100 }] }));
  async.set(CACHE, JSON.stringify({ at: 1, quotes: { AAPL: { symbol: 'AAPL', price: 200 } }, rate: 3.7, charts: {} }));
  if (lang) group.set(IOS, JSON.stringify({ v: 1, lang, positions: [{ symbol: 'AAPL', shares: 10, cost: 1000 }], snapshot: { value: '$2,000.00' } }));
  await v.openAccount('a@example.com');
  return v;
}

describe('widget wipe on account switch', () => {
  beforeEach(() => {
    async.clear();
    group.clear();
    Object.assign(native, { os: 'ios', locale: 'en', reloads: 0, refreshes: 0 });
    vi.resetModules();
  });

  it('iOS sign-out: clears the cache and writes an empty payload in the shown language', async () => {
    const v = await signedInA('he');
    await v.parkAccount();
    await vi.waitFor(() => expect(native.reloads).toBe(1));

    expect(async.has(CACHE)).toBe(false);
    const p = JSON.parse(group.get(IOS)!);
    expect(p.positions).toEqual([]);
    expect(p.lab).toBeNull();
    expect(p.snapshot).toMatchObject({ value: null, movers: [], rate: null });
    expect(JSON.stringify(p)).not.toContain('AAPL');
    // Hebrew stays Hebrew: the empty message and labels come from the he strings.
    const { STRINGS } = await import('@/i18n/strings');
    expect(p.lang).toBe('he');
    expect(p.labels.empty).toBe(STRINGS.he.widget.empty);
    expect(p.markets[0].label).toBe(STRINGS.he.clock.wallStreet);
    expect(p.snapshot.updated).toMatch(/^עודכן \d\d:\d\d$/);
    expect(native.refreshes).toBe(0);
  });

  it('iOS with no earlier payload: empty payload in the phone language (English)', async () => {
    const v = await signedInA(null);
    await v.parkAccount();
    await vi.waitFor(() => expect(native.reloads).toBe(1));
    const { STRINGS } = await import('@/i18n/strings');
    const p = JSON.parse(group.get(IOS)!);
    expect(p.lang).toBe('en');
    expect(p.labels.empty).toBe(STRINGS.en.widget.empty);
    expect(p.snapshot.updated).toMatch(/^Updated \d\d:\d\d$/);
  });

  it('Android account switch: clears the cache and redraws the widget, no iOS write', async () => {
    native.os = 'android';
    const v = await signedInA(null);
    await v.openAccount('b@example.com');
    await vi.waitFor(() => expect(native.refreshes).toBe(1));
    expect(async.has(CACHE)).toBe(false);
    expect(group.has(IOS)).toBe(false);
    expect(native.reloads).toBe(0);
  });

  it('does nothing while no account switch happens', async () => {
    await signedInA('en');
    await new Promise((r) => setTimeout(r, 10));
    expect(async.has(CACHE)).toBe(true);
    expect(JSON.parse(group.get(IOS)!).positions).toHaveLength(1);
    expect(native.reloads + native.refreshes).toBe(0);
  });
});
