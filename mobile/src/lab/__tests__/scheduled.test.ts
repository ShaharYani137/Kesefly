/** Scheduled notifications by kind (state/scheduled.ts) with an in-memory expo-notifications mock. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Req = { identifier: string; content: { data: Record<string, unknown> | null } };

const scheduled = new Map<string, Req>();

vi.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: async () => [...scheduled.values()],
  cancelScheduledNotificationAsync: async (id: string) => void scheduled.delete(id),
}));

function add(identifier: string, data: Record<string, unknown> | null) {
  scheduled.set(identifier, { identifier, content: { data } });
}

describe('scheduled notifications', () => {
  beforeEach(() => {
    scheduled.clear();
    add('tip-1', { kind: 'tips' });
    add('tip-old', null); // scheduled before kinds existed: counts as a tip
    add('bell', { kind: 'lab-time', url: '/lab/scanner' });
    add('flat', { kind: 'lab-time', url: '/lab' });
    add('stop', { kind: 'lab-price', url: '/lab/setup/AAPL' });
    add('other', { kind: 'something-else' });
  });

  it('cancels only the given kind', async () => {
    const { cancelScheduled } = await import('@/state/scheduled');
    expect(await cancelScheduled('lab-time')).toBe(2);
    expect([...scheduled.keys()].sort()).toEqual(['other', 'stop', 'tip-1', 'tip-old']);
  });

  it('cancels tips, Lab time and Lab price alerts on "Delete all data"', async () => {
    const { cancelAllScheduled } = await import('@/state/scheduled');
    expect(await cancelAllScheduled()).toBe(5);
    // Only notifications that no known kind owns are left.
    expect([...scheduled.keys()]).toEqual(['other']);
  });

  it('does nothing when none are scheduled', async () => {
    scheduled.clear();
    const { cancelAllScheduled } = await import('@/state/scheduled');
    expect(await cancelAllScheduled()).toBe(0);
  });
});
