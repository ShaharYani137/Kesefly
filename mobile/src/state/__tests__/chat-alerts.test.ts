/**
 * Chat notifications (state/chat-alerts.ts), P-121: each chat is marked as notified right after
 * its notification is posted, and a check stops at RUN_DEADLINE_MS. In-memory AsyncStorage,
 * mocked notifications, chat list and sign-in state.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RUN_DEADLINE_MS } from '@/state/event-lock';

const m = vi.hoisted(() => ({
  store: new Map<string, string>(),
  listConversations: vi.fn(),
  notify: vi.fn(),
  badge: vi.fn(),
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => m.store.get(k) ?? null,
    setItem: async (k: string, v: string) => void m.store.set(k, v),
    removeItem: async (k: string) => void m.store.delete(k),
  },
}));
vi.mock('expo-notifications', () => ({ scheduleNotificationAsync: m.notify, setBadgeCountAsync: m.badge }));
vi.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: async () => {},
  unregisterTaskAsync: async () => {},
}));
vi.mock('expo-task-manager', () => ({ defineTask: () => {}, isTaskRegisteredAsync: async () => false }));
vi.mock('react-native', () => ({ AppState: { currentState: 'background' } }));
vi.mock('@/chat/api', () => ({ listConversations: m.listConversations }));
vi.mock('@/state/auth', () => ({ CLOUD: true, getAccessToken: async () => 'token' }));
vi.mock('@/ui/bidi', () => ({ bidi: (t: string) => t }));
vi.mock('@/state/sounds', () => ({
  DEFAULT_SOUNDS: { tips: 'chime', events: 'alert', moves: 'coin', chat: 'bell' },
  channelId: (type: string, sound: string) => `${type}-${sound}`,
  contentSound: () => true,
  ensureSoundChannel: async () => {},
}));
vi.mock('@/state/app-store', () => ({
  STORAGE_KEY: 'investapp/state/v1',
  DEFAULT_PREFS: { sounds: { chat: 'bell' } },
  fill: (t: string, v: Record<string, unknown>) => t.replace('{n}', String(v.n)),
}));
vi.mock('@/i18n/strings', () => {
  const key = new Proxy({}, { get: (_t, k) => String(k) });
  const s = { chat: { group: 'Group', title: 'Chat', notifyMore: '+{n}' }, settings3: { soundNames: key, soundTypes: key } };
  return { STRINGS: { en: s, he: s } };
});

const NOTIFIED = 'investapp/chat/notified/v1';

const conv = (id: string, last_at: string) => ({
  id,
  is_group: false,
  title: null,
  peer_id: `p-${id}`,
  peer_username: id,
  peer_name: `Peer ${id}`,
  member_count: 2,
  last_body: `hello from ${id}`,
  last_sender: `p-${id}`,
  last_at,
  unread: 1,
});

const notified = () => JSON.parse(m.store.get(NOTIFIED) ?? 'null') as Record<string, string> | null;

describe('checkChats (P-121)', () => {
  beforeEach(() => {
    m.store.clear();
    m.store.set('investapp/state/v1', JSON.stringify({ lang: 'en' }));
    m.listConversations.mockReset().mockResolvedValue([conv('a', '2026-11-30T10:00:00Z'), conv('b', '2026-11-30T10:01:00Z')]);
    m.notify.mockReset().mockResolvedValue('id');
    m.badge.mockReset().mockResolvedValue(true);
    vi.resetModules();
  });
  afterEach(() => vi.useRealTimers());

  it('posts each new chat once and marks it', async () => {
    const { checkChats } = await import('@/state/chat-alerts');
    expect(await checkChats()).toBe(2);
    expect(notified()).toEqual({ a: '2026-11-30T10:00:00Z', b: '2026-11-30T10:01:00Z' });
    expect(await checkChats()).toBe(0);
    expect(m.notify).toHaveBeenCalledTimes(2);
  });

  it('a chat posted before the run dies is not posted again', async () => {
    m.notify.mockResolvedValueOnce('id').mockRejectedValueOnce(new Error('killed'));
    const { checkChats } = await import('@/state/chat-alerts');
    await expect(checkChats()).rejects.toThrow('killed');
    expect(notified()).toEqual({ a: '2026-11-30T10:00:00Z' });

    m.notify.mockClear();
    expect(await checkChats()).toBe(1);
    expect(m.notify.mock.calls[0][0].content.data.url).toBe('/chats/b');
  });

  it('quiet mode marks every new chat and posts nothing', async () => {
    const { checkChats } = await import('@/state/chat-alerts');
    expect(await checkChats(true)).toBe(0);
    expect(m.notify).not.toHaveBeenCalled();
    expect(notified()).toEqual({ a: '2026-11-30T10:00:00Z', b: '2026-11-30T10:01:00Z' });
  });

  it('a slow chat list ends the run at the deadline with nothing posted or marked', async () => {
    vi.useFakeTimers();
    m.listConversations.mockReturnValueOnce(new Promise(() => {}));
    const { checkChats } = await import('@/state/chat-alerts');
    const p = checkChats();
    for (let i = 0; i < 1000 && !m.listConversations.mock.calls.length; i++) await Promise.resolve();
    expect(m.listConversations).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RUN_DEADLINE_MS);
    expect(await p).toBe(0);
    expect(m.notify).not.toHaveBeenCalled();
    expect(notified()).toBeNull();
  });
});

describe('checkChats deadline edge cases (P-121 QA)', () => {
  beforeEach(() => {
    m.store.clear();
    m.store.set('investapp/state/v1', JSON.stringify({ lang: 'en' }));
    m.listConversations.mockReset().mockResolvedValue([conv('a', '2026-11-30T10:00:00Z'), conv('b', '2026-11-30T10:01:00Z')]);
    m.notify.mockReset().mockResolvedValue('id');
    m.badge.mockReset().mockResolvedValue(true);
    vi.resetModules();
  });
  afterEach(() => vi.useRealTimers());

  it('time running out between two posts: the second chat stays unmarked and is posted next run', async () => {
    vi.useFakeTimers();
    m.notify.mockImplementationOnce(async () => void vi.advanceTimersByTime(RUN_DEADLINE_MS));
    const { checkChats } = await import('@/state/chat-alerts');
    expect(await checkChats()).toBe(1);
    expect(notified()).toEqual({ a: '2026-11-30T10:00:00Z' });
    vi.useRealTimers();

    m.notify.mockClear();
    expect(await checkChats()).toBe(1);
    expect(m.notify.mock.calls[0][0].content.data.url).toBe('/chats/b');
  });

  it('a chat-list error (not the deadline) is still thrown and marks nothing', async () => {
    m.listConversations.mockRejectedValueOnce(new Error('401'));
    const { checkChats } = await import('@/state/chat-alerts');
    await expect(checkChats()).rejects.toThrow('401');
    expect(notified()).toBeNull();
    expect(m.notify).not.toHaveBeenCalled();
  });

  it('leaves no deadline timer behind', async () => {
    vi.useFakeTimers();
    const { checkChats } = await import('@/state/chat-alerts');
    expect(await checkChats()).toBe(2);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('chat alert cap (P-211)', () => {
  // 7 chats with new messages, newest first (the order listConversations returns).
  const seven = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, i) => conv(id, `2026-12-07T10:0${9 - i}:00Z`));

  beforeEach(() => {
    m.store.clear();
    m.store.set('investapp/state/v1', JSON.stringify({ lang: 'en' }));
    m.listConversations.mockReset().mockResolvedValue(seven);
    m.notify.mockReset().mockResolvedValue('id');
    m.badge.mockReset().mockResolvedValue(true);
    vi.resetModules();
  });

  it('planChatAlerts: posts the newest 5 and leaves the other 2 unmarked', async () => {
    const { planChatAlerts } = await import('@/state/chat-alerts');
    const { post, marks } = planChatAlerts(seven, {}, false);
    expect(post.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(marks).toEqual({});
  });

  it('planChatAlerts: after the first 5 are marked, the remaining 2 are posted', async () => {
    const { planChatAlerts } = await import('@/state/chat-alerts');
    const first = Object.fromEntries(seven.slice(0, 5).map((c) => [c.id, c.last_at]));
    const { post, marks } = planChatAlerts(seven, first, false);
    expect(post.map((c) => c.id)).toEqual(['f', 'g']);
    expect(marks).toEqual(first);
  });

  it('planChatAlerts: quiet mode posts nothing and marks all 7', async () => {
    const { planChatAlerts } = await import('@/state/chat-alerts');
    const { post, marks } = planChatAlerts(seven, {}, true);
    expect(post).toEqual([]);
    expect(Object.keys(marks).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  });

  it('planChatAlerts: drops marks of chats the user left', async () => {
    const { planChatAlerts } = await import('@/state/chat-alerts');
    const { marks } = planChatAlerts(seven, { gone: '2026-01-01T00:00:00Z', a: seven[0].last_at }, false);
    expect(marks).toEqual({ a: seven[0].last_at });
  });

  it('checkChats: 7 unread chats are all posted over two runs, each once', async () => {
    const { checkChats } = await import('@/state/chat-alerts');
    expect(await checkChats()).toBe(5);
    expect(Object.keys(notified() ?? {}).sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(await checkChats()).toBe(2);
    expect(await checkChats()).toBe(0);
    const urls = m.notify.mock.calls.map((call) => call[0].content.data.url);
    expect(urls).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => `/chats/${id}`));
    expect(Object.keys(notified() ?? {}).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  });
});
