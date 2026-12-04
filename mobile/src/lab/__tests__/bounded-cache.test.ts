import { afterEach, describe, expect, it } from 'vitest';

import { setBounded } from '@/engine/bounded-cache';
import { getCandles } from '@/lab/candles';

type E = { at: number; ttl: number };
const byTtl = (e: E) => e.ttl;

describe('setBounded (P-177)', () => {
  it('drops expired entries on set, each by its own TTL', () => {
    const m = new Map<string, E>();
    m.set('short', { at: 0, ttl: 20_000 });
    m.set('long', { at: 0, ttl: 600_000 });
    setBounded(m, 'new', { at: 30_000, ttl: 20_000 }, byTtl, 300, 30_000);
    expect([...m.keys()]).toEqual(['long', 'new']);
  });

  it('treats an entry exactly at its TTL as expired, like the readers do', () => {
    const m = new Map<string, E>([['a', { at: 0, ttl: 1000 }]]);
    setBounded(m, 'b', { at: 1000, ttl: 1000 }, byTtl, 300, 1000);
    expect(m.has('a')).toBe(false);
  });

  it('caps the map, evicting the oldest set first', () => {
    const m = new Map<string, E>();
    for (let i = 0; i < 5; i++) setBounded(m, `k${i}`, { at: 0, ttl: 1e9 }, byTtl, 3, 0);
    expect([...m.keys()]).toEqual(['k2', 'k3', 'k4']);
  });

  it('re-inserts on set so a refreshed key counts as newest', () => {
    const m = new Map<string, E>();
    for (const k of ['a', 'b', 'c']) setBounded(m, k, { at: 0, ttl: 1e9 }, byTtl, 3, 0);
    setBounded(m, 'a', { at: 1, ttl: 1e9 }, byTtl, 3, 1);
    setBounded(m, 'd', { at: 2, ttl: 1e9 }, byTtl, 3, 2);
    expect([...m.keys()]).toEqual(['c', 'a', 'd']);
  });

  it('keeps fresh entries under the cap untouched', () => {
    const m = new Map<string, E>();
    const a = { at: 0, ttl: 60_000 };
    setBounded(m, 'a', a, byTtl, 300, 0);
    setBounded(m, 'b', { at: 10_000, ttl: 60_000 }, byTtl, 300, 10_000);
    expect(m.get('a')).toBe(a);
    expect(m.size).toBe(2);
  });
});

describe('getCandles cache', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('still serves a fresh hit without a second request', async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      const body = { chart: { result: [{ meta: { symbol: 'P177', currency: 'USD', regularMarketPrice: 10 }, timestamp: [1], indicators: { quote: [{ close: [10] }] } }] } };
      return new Response(JSON.stringify(body), { status: 200 });
    }) as unknown as typeof fetch;
    const first = await getCandles('p177', '1d', '3mo');
    const second = await getCandles('P177', '1d', '3mo');
    expect(calls).toBe(1);
    expect(second).toBe(first);
    expect(second.price).toBe(10);
  });
});
