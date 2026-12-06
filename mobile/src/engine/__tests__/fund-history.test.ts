import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  calmerOf,
  combineHistories,
  cutToRange,
  FUND_MOVE_FRESH_MS,
  getHistory,
  getQuote,
  getRangedHistory,
  type HistoryPoint,
  freshMoveTime,
  moveKey,
  parseMayaDate,
  pruneMoveKeys,
  isPartial,
  MAYA_TIMEOUT_MS,
  MOVE_FRESH_MS,
  StockError,
  yearlyStats,
} from '@/engine/stocks';

const DAY = 86400_000;
const NOW = Date.UTC(2026, 11, 6, 12);

/** Daily closes for the last `days` days, ending at `end`, oldest first. */
const daily = (days: number, end = NOW, from = 100): HistoryPoint[] =>
  Array.from({ length: days }, (_, i) => ({ t: end - (days - 1 - i) * DAY, close: from + i }));

/** Maya history rows (agorot, newest first, as Maya sends them) for the last `days` days. */
const mayaRows = (days: number) =>
  daily(days, Date.now())
    .map((p) => ({ tradeDate: new Date(p.t).toISOString(), purchasePrice: p.close }))
    .reverse();

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const realFetch = globalThis.fetch;
const stubFetch = (f: () => Promise<Response>) => {
  globalThis.fetch = f as unknown as typeof fetch;
};
afterEach(() => {
  globalThis.fetch = realFetch;
  vi.useRealTimers();
});

describe('cutToRange', () => {
  const month = daily(30);

  it('keeps the last point before the range start as the starting value', () => {
    const r = cutToRange(month, '1W', NOW);
    // Points at NOW-6d .. NOW are inside; NOW-7d sits exactly on the start; nothing older is kept.
    expect(r.points[0].t).toBe(NOW - 7 * DAY);
    expect(r.points.at(-1)!.t).toBe(NOW);
    expect(r.points).toHaveLength(8);
    expect(r.partial).toBe(false);
  });

  it('1D on daily prices gives the most recent daily move', () => {
    const r = cutToRange(month, '1D', NOW);
    expect(r.points.map((p) => p.t)).toEqual([NOW - DAY, NOW]);
    expect(r.partial).toBe(false);
    // Weekend: the last price is two days old, still the last two prices.
    const r2 = cutToRange(month, '1D', NOW + 2 * DAY);
    expect(r2.points.map((p) => p.t)).toEqual([NOW - DAY, NOW]);
  });

  it('flags a month of data as partial for 6M and 1Y, but not for 1M', () => {
    expect(cutToRange(month, '1M', NOW).partial).toBe(false);
    expect(cutToRange(month, '6M', NOW).partial).toBe(true);
    const y = cutToRange(month, '1Y', NOW);
    expect(y.partial).toBe(true);
    expect(y.points).toHaveLength(30);
  });

  it('counts about 300 days as covering a year', () => {
    expect(cutToRange(daily(305), '1Y', NOW).partial).toBe(false);
    expect(cutToRange(daily(280), '1Y', NOW).partial).toBe(true);
  });

  it('never flags 1D or 1W as partial', () => {
    expect(isPartial([{ t: NOW - 3600_000, close: 1 }], '1D', NOW)).toBe(false);
    expect(isPartial([], '1W', NOW)).toBe(false);
    expect(isPartial([], '1Y', NOW)).toBe(true);
  });
});

describe('Maya fund history', () => {
  it('sends one request per fund for every range, also while it is in flight', async () => {
    const fetch = vi.fn(async () => json(mayaRows(30)));
    stubFetch(fetch);
    const [d, m, y, again] = await Promise.all([
      getRangedHistory('5111111.TA', '1D'),
      getRangedHistory('5111111.TA', '1M'),
      getRangedHistory('5111111.TA', '1Y'),
      getHistory('5111111.ta', '6M'),
    ]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(d.points).toHaveLength(2);
    expect(m.partial).toBe(false);
    expect(y.partial).toBe(true);
    expect(again).toHaveLength(30);
    // Agorot converted to shekels, oldest first.
    expect(y.points[0].close).toBe(1);
    expect(y.points.at(-1)!.close).toBeCloseTo(1.29);
    await getHistory('5111111.TA', '1W');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not keep a failed request: the next call tries again', async () => {
    let n = 0;
    stubFetch(async () => (++n === 1 ? json({}, 500) : json(mayaRows(30))));
    await expect(getHistory('5222222.TA', '1M')).rejects.toBeInstanceOf(StockError);
    expect(await getHistory('5222222.TA', '1M')).toHaveLength(30);
    expect(n).toBe(2);
  });

  it('maps HTTP 429 to the rateLimit error', async () => {
    stubFetch(async () => json({}, 429));
    await expect(getHistory('5333333.TA', '1M')).rejects.toMatchObject({ code: 'rateLimit' });
    await expect(getQuote('5333333.TA', true)).rejects.toMatchObject({ code: 'rateLimit' });
  });

  it('fund quote: no 52-week range, and no made-up time when Maya gives none', async () => {
    stubFetch(async () => json({ name: 'Fund', purchasePrice: 12345, yields: { dayYield: 1 } }));
    const q = await getQuote('5444444.TA', true);
    expect(q.price).toBeCloseTo(123.45);
    expect(q.time).toBe(0);
    expect(q.yearHigh).toBeNull();
    expect(q.yearLow).toBeNull();
    stubFetch(async () => json({ name: 'Fund', purchasePrice: 12345, ratesAsOf: '2026-12-04T00:00:00' }));
    // Zone-less Maya date = Israel midnight (UTC+2 in December), whatever the phone's zone.
    expect((await getQuote('5444444.TA', true)).time).toBe(Date.UTC(2026, 11, 3, 22));
  });
});

describe('combineHistories (portfolio chart)', () => {
  it('a fund with only a month adds no jump on 1Y', () => {
    const stock = { symbol: 'AAPL', shares: 1, currency: 'USD', points: daily(365, NOW, 100).map((p) => ({ ...p, close: 100 })) };
    const fund = { symbol: '5111111.TA', shares: 10, currency: 'USD', points: daily(30, NOW, 50).map((p) => ({ ...p, close: 50 })) };
    const out = combineHistories([stock, fund], '1Y', 'USD', null);
    expect(out).toHaveLength(365);
    // Flat prices: the value is the same from the first day to the last.
    expect(new Set(out.map((p) => p.close))).toEqual(new Set([600]));
  });

  it('1D: the chart spans the stock session, the fund counts at its latest price', () => {
    const open = NOW - 6 * 3600_000;
    const stock = { symbol: 'AAPL', shares: 1, currency: 'USD', points: Array.from({ length: 13 }, (_, i) => ({ t: open + i * 1800_000, close: 100 + i })) };
    // Fund prices: two days ago and earlier today (before the session opened).
    const fund = { symbol: '5111111.TA', shares: 1, currency: 'USD', points: [{ t: NOW - 2 * DAY, close: 40 }, { t: open - 3600_000, close: 50 }] };
    const out = combineHistories([stock, fund], '1D', 'USD', null);
    expect(out[0].t).toBe(Math.floor(open / 1800_000) * 1800_000);
    expect(out).toHaveLength(13);
    expect(out[0].close).toBe(150);
    expect(out.at(-1)!.close).toBe(162);
  });

  it('a funds-only portfolio uses the fund dates', () => {
    const fund = { symbol: '5111111.TA', shares: 2, currency: 'ILS', points: daily(5) };
    const out = combineHistories([fund], '1M', 'ILS', null);
    expect(out.map((p) => p.close)).toEqual([200, 202, 204, 206, 208]);
  });

  it('throws without enough data', () => {
    expect(() => combineHistories([{ symbol: 'AAPL', shares: 1, currency: 'USD', points: [] }], '1M', 'USD', null)).toThrow();
  });
});

describe('big-move alert freshness (freshMoveTime)', () => {
  const H = 3600_000;

  it('stocks: within 18 hours, and never with an unknown time', async () => {
    expect(await freshMoveTime({ symbol: 'AAPL', time: NOW - 17 * H }, NOW)).toBe(NOW - 17 * H);
    expect(await freshMoveTime({ symbol: 'AAPL', time: NOW - MOVE_FRESH_MS - 1 }, NOW)).toBeNull();
    expect(await freshMoveTime({ symbol: 'AAPL', time: 0 }, NOW)).toBeNull();
  });

  it('funds: the latest trading day (local midnight) stays fresh for about 36 hours', async () => {
    const midnight = NOW - 30 * H; // yesterday's price, checked the next morning
    expect(await freshMoveTime({ symbol: '5111111.TA', time: midnight }, NOW)).toBe(midnight);
    expect(await freshMoveTime({ symbol: '5111111.TA', time: NOW - FUND_MOVE_FRESH_MS - 1 }, NOW)).toBeNull();
  });

  it('funds without ratesAsOf: judged by the newest day in the price history', async () => {
    const fetch = vi.fn(async () => json(mayaRows(30)));
    stubFetch(fetch);
    // mayaRows ends today, so the newest trading day is fresh.
    expect(await freshMoveTime({ symbol: '5666666.TA', time: 0 })).not.toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
    // A week later the same history is stale.
    expect(await freshMoveTime({ symbol: '5666666.TA', time: 0 }, Date.now() + 7 * 24 * H)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('funds without any date: not fresh', async () => {
    stubFetch(async () => json({}, 500));
    expect(await freshMoveTime({ symbol: '5777777.TA', time: 0 }, NOW)).toBeNull();
  });
});

describe('big-move alert dedupe key', () => {
  it('a fund move fresh on two calendar days gets one key (its trading day)', () => {
    const day = parseMayaDate('2026-12-04T00:00:00');
    // Alerted 19:00 IST Dec 4, checked again 08:00 IST Dec 5: same key, so no second alert.
    expect(moveKey('5111111.TA', day)).toBe('5111111.TA|2026-12-04');
    expect(moveKey('5111111.TA', day)).toBe(moveKey('5111111.TA', parseMayaDate('2026-12-04')));
  });

  it('stocks: keyed by the quote day in Israel time (a US close is still the same day)', () => {
    // 16:00 New York = 21:00 UTC = 23:00 Israel, Dec 4.
    expect(moveKey('AAPL', Date.UTC(2026, 11, 4, 21))).toBe('AAPL|2026-12-04');
  });

  it('pruning keeps the last few days and drops older keys', () => {
    const now = Date.UTC(2026, 11, 6, 10);
    const keys = ['A|2026-12-06', 'B|2026-12-05', 'C|2026-12-03', 'D|2026-12-02', 'E|2026-11-20'];
    expect(pruneMoveKeys(keys, now)).toEqual(['A|2026-12-06', 'B|2026-12-05', 'C|2026-12-03']);
  });
});

describe('parseMayaDate', () => {
  it('reads zone-less dates as Israel time (winter UTC+2, summer UTC+3)', () => {
    expect(parseMayaDate('2026-12-04T00:00:00')).toBe(Date.UTC(2026, 11, 3, 22));
    expect(parseMayaDate('2026-07-01T00:00:00')).toBe(Date.UTC(2026, 5, 30, 21));
    expect(parseMayaDate('2026-12-04T00:00:00Z')).toBe(Date.UTC(2026, 11, 4));
    expect(parseMayaDate('nonsense')).toBeNaN();
  });
});

describe('compare: no yearly figures from a partial history', () => {
  const year = { points: daily(365).map((p, i) => ({ ...p, close: 100 + (i % 2) })), partial: false };
  const calmYear = { points: daily(365), partial: false };
  const month = { points: daily(30), partial: true };

  it('yearlyStats is null for a fund month', () => {
    expect(yearlyStats(month)).toBeNull();
    expect(yearlyStats(year)?.volatility).toBeGreaterThan(0);
  });

  it('calmerOf answers only when both sides cover a year', () => {
    expect(calmerOf({ key: 'AAPL', h: year }, { key: 'SPY', h: calmYear })).toBe('SPY');
    expect(calmerOf({ key: 'AAPL', h: year }, { key: '5111111.TA', h: month })).toBeNull();
    expect(calmerOf({ key: '5111111.TA', h: month }, { key: 'AAPL', h: year })).toBeNull();
  });
});

describe('Maya request timeout', () => {
  it('aborts a stalled request after MAYA_TIMEOUT_MS with a network error', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    stubFetch(((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise<Response>((_, reject) => signal?.addEventListener('abort', () => reject(new Error('aborted'))));
    }) as unknown as () => Promise<Response>);
    const err = getHistory('5888888.TA', '1M').catch((e: unknown) => e);
    vi.advanceTimersByTime(MAYA_TIMEOUT_MS - 1);
    expect(signal?.aborted).toBe(false);
    vi.advanceTimersByTime(1);
    expect(signal?.aborted).toBe(true);
    vi.useRealTimers();
    expect(await err).toMatchObject({ code: 'network', message: 'timeout' });
  });
});
