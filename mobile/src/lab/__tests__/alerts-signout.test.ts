/**
 * P-239: an alert check that is still running when the account changes (sign-out / sign-in)
 * must not post the old account's alerts or write its marks into the next account's live keys.
 * Real account vault, in-memory storage and notification mocks.
 */
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const async = new Map<string, string>();
const secure = new Map<string, string>();
const posted: unknown[] = [];
const badges: number[] = [];
/** Runs inside the mocked network calls, to swap accounts mid-check. */
const hooks: {
  events?: () => Promise<void>;
  quotes?: () => Promise<void>;
  chats?: () => Promise<void>;
  /** Runs after each posted notification (n = how many so far). */
  post?: (n: number) => Promise<void>;
} = {};
/** Extra items the mocked fetches return, for checks that post more than one alert. */
const extra: { events: unknown[]; holdings: number; convs: unknown[] } = { events: [], holdings: 0, convs: [] };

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
  getItemAsync: async (k: string) => secure.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void secure.set(k, v),
  deleteItemAsync: async (k: string) => void secure.delete(k),
}));
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_a: string, v: string) => createHash('sha256').update(v).digest('hex'),
}));
vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
  AndroidImportance: { HIGH: 4, DEFAULT: 3 },
  scheduleNotificationAsync: async (n: unknown) => {
    posted.push(n);
    await hooks.post?.(posted.length);
  },
  setBadgeCountAsync: async (n: number) => (badges.push(n), true),
  setNotificationChannelAsync: async () => null,
  deleteNotificationChannelAsync: async () => undefined,
  getNotificationChannelsAsync: async () => [],
}));
vi.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: async () => undefined,
  unregisterTaskAsync: async () => undefined,
}));
vi.mock('expo-task-manager', () => ({ defineTask: () => undefined, isTaskRegisteredAsync: async () => false }));
vi.mock('react-native', () => ({ AppState: { currentState: 'background' }, Platform: { OS: 'ios' } }));
vi.mock('@/ui/bidi', () => ({ bidi: (s: string) => s, ltr: (s: string) => s }));
vi.mock('@/state/sounds', () => ({
  DEFAULT_SOUNDS: { tips: 'chime', events: 'alert', moves: 'coin', chat: 'bell' },
  channelId: (t: string, s: string) => `${t}-${s}`,
  contentSound: () => true,
  ensureSoundChannel: async () => undefined,
}));
vi.mock('@/state/app-store', () => ({
  STORAGE_KEY: 'investapp/state/v1',
  DEFAULT_PREFS: { alertScope: 'important', moveThreshold: 3, quietHours: false, sounds: {} },
  fill: (t: string, v: Record<string, string | number> = {}) => t.replace(/\{(\w+)\}/g, (_m, k: string) => String(v[k] ?? '')),
}));
vi.mock('@/engine/news', () => ({
  getEvents: async () => {
    await hooks.events?.();
    return [
      { id: 'e1', title: 'Fed cuts rates', link: 'https://x', source: 'CNBC', lang: 'en', time: Date.now(), category: 'rates', impact: 'high', direction: null, affects: ['AAPL'], direct: true, score: 10 },
      ...extra.events,
    ];
  },
}));
vi.mock('@/engine/stocks', () => ({
  getQuotes: async () => {
    await hooks.quotes?.();
    return { AAPL: { changePct: 0.05, time: Date.now() }, MSFT: { changePct: -0.06, time: Date.now() } };
  },
}));
vi.mock('@/state/auth', () => ({ CLOUD: true, getAccessToken: async () => 'token' }));
vi.mock('@/chat/api', () => ({
  listConversations: async () => {
    await hooks.chats?.();
    return [{ id: 'c1', is_group: false, peer_name: 'Dana', unread: 2, last_at: '2026-12-09T10:00:00Z', last_body: 'hi' }, ...extra.convs];
  },
}));

const STATE = 'investapp/state/v1';
const SEEN = 'investapp/events/seen/v1';
const NOTIFIED = 'investapp/chat/notified/v1';

beforeEach(() => {
  async.clear();
  secure.clear();
  posted.length = 0;
  badges.length = 0;
  hooks.events = hooks.quotes = hooks.chats = hooks.post = undefined;
  extra.events = [];
  extra.convs = [];
  async.set(STATE, JSON.stringify({ lang: 'en', eventAlerts: true, holdings: [{ symbol: 'AAPL' }], prefs: { quietHours: false } }));
});

describe('event alerts across sign-out (P-239)', () => {
  it('posts and saves seen ids when the account does not change', async () => {
    const { checkEvents } = await import('@/state/event-alerts');
    expect(await checkEvents()).toBe(2); // one story + one big move
    expect(posted.length).toBe(2);
    const seen = JSON.parse(async.get(SEEN) ?? '{}');
    expect(seen.ids).toContain('e1');
    expect(seen.moves.length).toBe(1);
  });

  it('sign-out during the news fetch: no alert, no write to the live seen key', async () => {
    const vault = await import('@/state/account-vault');
    const { checkEvents } = await import('@/state/event-alerts');
    await vault.openAccount('a@example.com');
    hooks.events = () => vault.parkAccount();
    expect(await checkEvents()).toBe(0);
    expect(posted.length).toBe(0);
    expect(async.has(SEEN)).toBe(false);
  });

  it('sign-out during the quotes fetch: no move alert for the old account, no write', async () => {
    const vault = await import('@/state/account-vault');
    const { checkEvents } = await import('@/state/event-alerts');
    await vault.openAccount('a@example.com');
    hooks.quotes = () => vault.parkAccount();
    expect(await checkEvents()).toBe(1); // the story went out before the swap
    expect(posted.length).toBe(1);
    expect(async.has(SEEN)).toBe(false);
  });

  // QA (P-239): swaps at points where only one guard stands before the next side effect.
  it('sign-out while the first story is posted: the second story is not posted', async () => {
    const vault = await import('@/state/account-vault');
    const { checkEvents } = await import('@/state/event-alerts');
    await vault.openAccount('a@example.com');
    extra.events = [{ id: 'e2', title: 'CPI hot', link: 'https://y', source: 'CNBC', lang: 'en', time: Date.now(), category: 'rates', impact: 'high', direction: null, affects: ['AAPL'], direct: true, score: 9 }];
    hooks.post = async (n) => {
      if (n === 1) await vault.parkAccount();
    };
    expect(await checkEvents()).toBe(1);
    expect(posted.length).toBe(1);
    expect(async.has(SEEN)).toBe(false);
  });

  it('sign-out while the first move alert is posted: no second move alert', async () => {
    const vault = await import('@/state/account-vault');
    const { checkEvents } = await import('@/state/event-alerts');
    await vault.openAccount('a@example.com');
    async.set(STATE, JSON.stringify({ lang: 'en', eventAlerts: true, holdings: [{ symbol: 'AAPL' }, { symbol: 'MSFT' }], prefs: { quietHours: false } }));
    hooks.post = async (n) => {
      if (n === 2) await vault.parkAccount(); // story, then the first move
    };
    expect(await checkEvents()).toBe(2);
    expect(posted.length).toBe(2);
    expect(async.has(SEEN)).toBe(false);
  });

  it('sign-out while the last alert is posted: seen ids are not written to the live key', async () => {
    const vault = await import('@/state/account-vault');
    const { checkEvents } = await import('@/state/event-alerts');
    await vault.openAccount('a@example.com');
    hooks.post = async (n) => {
      if (n === 2) await vault.parkAccount(); // the move alert, after the story
    };
    expect(await checkEvents()).toBe(2);
    expect(async.has(SEEN)).toBe(false);
  });
});

describe('chat alerts across sign-out (P-239)', () => {
  it('posts and saves marks when the account does not change', async () => {
    const { checkChats } = await import('@/state/chat-alerts');
    expect(await checkChats()).toBe(1);
    expect(posted.length).toBe(1);
    expect(badges).toEqual([2]);
    expect(JSON.parse(async.get(NOTIFIED) ?? '{}')).toEqual({ c1: '2026-12-09T10:00:00Z' });
  });

  it('sign-out during the chat fetch: no notification, badge or marks', async () => {
    const vault = await import('@/state/account-vault');
    const { checkChats } = await import('@/state/chat-alerts');
    await vault.openAccount('a@example.com');
    hooks.chats = () => vault.parkAccount();
    expect(await checkChats()).toBe(0);
    expect(posted.length).toBe(0);
    expect(badges.length).toBe(0);
    expect(async.has(NOTIFIED)).toBe(false);
  });

  it('sign-out while the first message alert is posted: the second is not posted', async () => {
    const vault = await import('@/state/account-vault');
    const { checkChats } = await import('@/state/chat-alerts');
    await vault.openAccount('a@example.com');
    extra.convs = [{ id: 'c2', is_group: false, peer_name: 'Noa', unread: 1, last_at: '2026-12-09T09:00:00Z', last_body: 'yo' }];
    hooks.post = async (n) => {
      if (n === 1) await vault.parkAccount();
    };
    expect(await checkChats()).toBe(1);
    expect(posted.length).toBe(1);
    expect(async.has(NOTIFIED)).toBe(false);
  });

  it('sign-out while the last message alert is posted: marks are not written', async () => {
    const vault = await import('@/state/account-vault');
    const { checkChats } = await import('@/state/chat-alerts');
    await vault.openAccount('a@example.com');
    hooks.post = () => vault.parkAccount();
    expect(await checkChats()).toBe(1);
    expect(async.has(NOTIFIED)).toBe(false);
  });

  it('quiet check (app on screen): badge and marks, no notification', async () => {
    const { checkChats } = await import('@/state/chat-alerts');
    expect(await checkChats(true)).toBe(0);
    expect(posted.length).toBe(0);
    expect(badges).toEqual([2]);
    expect(JSON.parse(async.get(NOTIFIED) ?? '{}')).toEqual({ c1: '2026-12-09T10:00:00Z' });
  });
});
