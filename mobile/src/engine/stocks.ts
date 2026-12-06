/**
 * Free market data, no API key: Yahoo Finance public chart endpoint
 * (https://query1.finance.yahoo.com/v8/finance/chart/<symbol>).
 *
 * Covers US symbols (AAPL, SPY) and Tel Aviv symbols with the `.TA` suffix (TEVA.TA, ^TA125.TA).
 * Tel Aviv stocks are quoted in agorot (currency "ILA"); we convert to shekels (ILS).
 *
 * Caveat: this endpoint is unofficial and has no service guarantee. Prices may be delayed.
 * Keep all access in this file so the provider can be swapped without touching the UI.
 */

import { zoned, zoneOffset } from '@/engine/clock';

export type Quote = {
  symbol: string;
  name: string;
  /** ISO currency of the price, e.g. USD or ILS. */
  currency: string;
  /** Current price. */
  price: number;
  /** Change since previous close. */
  change: number;
  /** Change since previous close, as a fraction (0.012 = 1.2%). */
  changePct: number;
  high: number;
  low: number;
  open: number;
  prevClose: number;
  /** Quote time, ms since epoch. 0 when the source did not say (show no time, treat as stale). */
  time: number;
  /** 52-week range, in the display currency. Null when unknown (Israeli funds: Maya has about a month of prices). */
  yearHigh: number | null;
  yearLow: number | null;
  volume: number;
  exchange: string;
};

export class StockError extends Error {
  constructor(
    public code: 'notFound' | 'network' | 'rateLimit',
    message?: string,
  ) {
    super(message ?? code);
  }
}

const BASE = 'https://query1.finance.yahoo.com/v8/finance/chart/';
const CACHE_MS = 60_000;
const cache = new Map<string, { at: number; quote: Quote }>();

type ChartMeta = {
  symbol: string;
  currency?: string;
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketTime?: number;
  longName?: string;
  shortName?: string;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  regularMarketVolume?: number;
  fullExchangeName?: string;
};

type ChartResponse = {
  chart: {
    result?:
      | {
          meta: ChartMeta;
          indicators?: { quote?: { open?: (number | null)[] }[] };
        }[]
      | null;
    error?: { code: string; description: string } | null;
  };
};

// ---------- Israeli mutual funds (קרנות נאמנות) ----------
// Yahoo has no prices for them. Maya (maya.tase.co.il, the exchange's disclosure site) has the
// daily unit price in agorot and the last ~21 trading days. In the app a fund's symbol is its
// fund number + ".TA" (e.g. 5117957.TA); share symbols on Yahoo are letters, so no clash.
const MAYA = 'https://maya.tase.co.il/api/v1/funds/mutual/';

/** True for a mutual fund symbol: fund number + ".TA". */
export const isFund = (symbol: string) => /^\d{5,9}\.TA$/i.test(symbol);

type MayaFund = {
  name?: string;
  longName?: string;
  purchasePrice?: number;
  ratesAsOf?: string;
  yields?: { dayYield?: number | null };
};
type MayaHistoryRow = { tradeDate: string; purchasePrice: number };

/**
 * Maya dates have no zone ("2026-12-04T00:00:00"): they are Israel time (the trading day's midnight).
 * Parse them as Asia/Jerusalem, not the phone's zone. Dates with a zone are parsed as given. NaN when unreadable.
 */
export function parseMayaDate(s: string): number {
  if (/(Z|[+-]\d\d:?\d\d)$/i.test(s)) return Date.parse(s);
  const asUtc = Date.parse(/^\d{4}-\d\d-\d\d$/.test(s) ? `${s}T00:00:00Z` : `${s}Z`);
  if (!Number.isFinite(asUtc)) return NaN;
  return asUtc - zoneOffset('TLV', asUtc - 3 * 3600_000) * 3600_000;
}

/** Maya request timeout, same as the news feeds (news.ts: 12 s). */
export const MAYA_TIMEOUT_MS = 12_000;

async function maya<T>(path: string, init?: RequestInit): Promise<T> {
  // Abort (not just stop waiting) after MAYA_TIMEOUT_MS, so a stalled request on weak mobile data
  // does not hang the screen or the background task. The timer also covers reading the body.
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), MAYA_TIMEOUT_MS);
  try {
    let res: Response;
    try {
      res = await fetch(`${MAYA}${path}`, {
        ...init,
        signal: ctl.signal,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'Content-Type': 'application/json' },
      });
    } catch {
      throw new StockError('network', ctl.signal.aborted ? 'timeout' : undefined);
    }
    if (res.status === 404) throw new StockError('notFound');
    if (res.status === 429) throw new StockError('rateLimit');
    if (!res.ok) throw new StockError('network', `HTTP ${res.status}`);
    try {
      return (await res.json()) as T;
    } catch (e) {
      if (ctl.signal.aborted) throw new StockError('network', 'timeout');
      throw e;
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Full fund history per fund (Maya returns the same ~month whatever we ask), and the request in flight. */
const fundCache = new Map<string, { at: number; points: Promise<HistoryPoint[]> }>();

/**
 * Fund daily prices, oldest first, in shekels (Maya publishes agorot). About one month.
 * One Maya request per fund per 10 minutes: every range and screen shares it, also while it is in flight.
 */
function fundHistory(symbol: string): Promise<HistoryPoint[]> {
  const id = symbol.split('.')[0];
  const hit = fundCache.get(id);
  if (hit && Date.now() - hit.at < HIST_CACHE_MS) return hit.points;
  const points = maya<MayaHistoryRow[]>(`${id}/history`, { method: 'POST', body: '{}' }).then((rows) => {
    const pts = rows
      .map((r) => ({ t: parseMayaDate(r.tradeDate), close: r.purchasePrice / 100 }))
      .filter((p) => p.close > 0 && Number.isFinite(p.t))
      .sort((a, b) => a.t - b.t);
    if (pts.length < 2) throw new StockError('notFound');
    return pts;
  });
  fundCache.set(id, { at: Date.now(), points });
  // A failed request is not cached: the next caller tries again.
  points.catch(() => {
    if (fundCache.get(id)?.points === points) fundCache.delete(id);
  });
  return points;
}

async function fundQuote(sym: string): Promise<Quote> {
  const id = sym.split('.')[0];
  const f = await maya<MayaFund>(id);
  if (!f.purchasePrice) throw new StockError('notFound');
  const price = f.purchasePrice / 100;
  const dy = f.yields?.dayYield ?? 0;
  const prev = dy ? price / (1 + dy / 100) : price;
  const quote: Quote = {
    symbol: sym,
    name: f.name?.trim() || f.longName?.trim() || sym,
    currency: 'ILS',
    price,
    change: price - prev,
    changePct: prev ? (price - prev) / prev : 0,
    high: price,
    low: price,
    open: prev,
    prevClose: prev,
    // Unknown as-of time stays 0 (unknown), never "now": a missing date must not make old prices look fresh.
    time: (f.ratesAsOf && parseMayaDate(f.ratesAsOf)) || 0,
    // Maya has about a month of prices: no 52-week range.
    yearHigh: null,
    yearLow: null,
    volume: 0,
    exchange: 'Tel Aviv · Fund',
  };
  return quote;
}

/** A stock quote older than this is not "today" for a big-move alert (markets may be closed). */
export const MOVE_FRESH_MS = 18 * 3600_000;
/**
 * Design decision: a fund's price is dated by its trading day at local midnight (Maya), and is
 * published in the evening, so "fresh" means the latest trading day: about 36 hours from that midnight
 * (until about noon the next day). An 18-hour window would miss most fund moves.
 */
export const FUND_MOVE_FRESH_MS = 36 * 3600_000;

/**
 * The time of a quote's trading day when it is recent enough to alert on its daily move, else null.
 * Funds are judged by their latest trading day: the quote's as-of date, or, when Maya gave none
 * (time 0), the newest day in the fund's price history (the shared, cached request). An unknown
 * date is never fresh.
 */
export async function freshMoveTime(q: Pick<Quote, 'symbol' | 'time'>, now = Date.now()): Promise<number | null> {
  if (!isFund(q.symbol)) return q.time > 0 && now - q.time <= MOVE_FRESH_MS ? q.time : null;
  const day = q.time || (await fundHistory(q.symbol.toUpperCase()).then((p) => p.at(-1)?.t ?? 0, () => 0));
  return day > 0 && now - day <= FUND_MOVE_FRESH_MS ? day : null;
}

/** Trading day of instant `t` as YYYY-MM-DD, in Israel time (covers TASE, funds and the US session). */
export function tradeDay(t: number): string {
  const z = zoned('TLV', t);
  return `${z.year}-${String(z.month).padStart(2, '0')}-${String(z.day).padStart(2, '0')}`;
}

/**
 * Dedupe key for a big-move alert: symbol + the quote's trading day, so one day's move alerts once
 * even when it stays fresh across two calendar days (funds: 36 hours).
 */
export const moveKey = (symbol: string, t: number) => `${symbol}|${tradeDay(t)}`;

/** Keeps the move keys of the last few days (longer than any freshness window), drops older ones. */
export function pruneMoveKeys(keys: string[], now = Date.now()): string[] {
  const oldest = tradeDay(now - 3 * 86400_000);
  return keys.filter((k) => (k.split('|').pop() ?? '') >= oldest);
}

export async function getQuote(symbol: string, force = false): Promise<Quote> {
  const sym = symbol.toUpperCase();
  const hit = cache.get(sym);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return hit.quote;
  if (isFund(sym)) {
    const quote = await fundQuote(sym);
    cache.set(sym, { at: Date.now(), quote });
    return quote;
  }

  let res: Response;
  try {
    res = await fetch(`${BASE}${encodeURIComponent(sym)}?range=1d&interval=1d`, {
      // Yahoo rejects some default client user agents.
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    });
  } catch {
    throw new StockError('network');
  }
  if (res.status === 404) throw new StockError('notFound');
  if (res.status === 429) throw new StockError('rateLimit');
  if (!res.ok) throw new StockError('network', `HTTP ${res.status}`);

  const body = (await res.json()) as ChartResponse;
  const r = body.chart?.result?.[0];
  const m = r?.meta;
  if (!m || !m.regularMarketPrice) throw new StockError('notFound');

  // Tel Aviv prices come in agorot (ILA): 100 agorot = 1 shekel.
  const agorot = m.currency === 'ILA';
  const k = agorot ? 0.01 : 1;
  const price = m.regularMarketPrice * k;
  const prev = (m.chartPreviousClose ?? m.previousClose ?? m.regularMarketPrice) * k;
  const open = (r?.indicators?.quote?.[0]?.open?.[0] ?? m.regularMarketPrice) * k;

  const quote: Quote = {
    symbol: sym,
    name: m.shortName ?? m.longName ?? sym,
    currency: agorot ? 'ILS' : (m.currency ?? 'USD'),
    price,
    change: price - prev,
    changePct: prev ? (price - prev) / prev : 0,
    high: (m.regularMarketDayHigh ?? m.regularMarketPrice) * k,
    low: (m.regularMarketDayLow ?? m.regularMarketPrice) * k,
    open,
    prevClose: prev,
    time: m.regularMarketTime ? m.regularMarketTime * 1000 : Date.now(),
    yearHigh: (m.fiftyTwoWeekHigh ?? m.regularMarketDayHigh ?? m.regularMarketPrice) * k,
    yearLow: (m.fiftyTwoWeekLow ?? m.regularMarketDayLow ?? m.regularMarketPrice) * k,
    volume: m.regularMarketVolume ?? 0,
    exchange: m.fullExchangeName ?? '',
  };
  cache.set(sym, { at: Date.now(), quote });
  return quote;
}

/**
 * Symbols that look like tickers: starts with a letter (or ^ for an index), up to 6 letters/digits,
 * optional exchange suffix. Examples: AAPL, BRK.B, TEVA.TA, ^TA125.TA.
 */
export function isTicker(text: string): boolean {
  return /^\^?[A-Z][A-Z0-9]{0,5}(\.[A-Z]{1,2})?$/.test(text);
}

const LOCALE = { en: 'en-US', he: 'he-IL' } as const;

export function formatPrice(v: number, currency: string, lang: 'en' | 'he'): string {
  try {
    return new Intl.NumberFormat(LOCALE[lang], {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(v);
  } catch {
    return `${v.toFixed(2)} ${currency}`;
  }
}

export function formatSigned(v: number, currency: string, lang: 'en' | 'he', pct = false): string {
  try {
    return new Intl.NumberFormat(LOCALE[lang], {
      style: pct ? 'percent' : 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      signDisplay: 'exceptZero',
    }).format(v);
  } catch {
    const s = pct ? `${(v * 100).toFixed(2)}%` : v.toFixed(2);
    return v > 0 ? `+${s}` : s;
  }
}

/** Chart ranges offered in the UI, mapped to Yahoo range + interval. */
export const RANGES = {
  '1D': { range: '1d', interval: '5m' },
  '1W': { range: '5d', interval: '30m' },
  '1M': { range: '1mo', interval: '1d' },
  '6M': { range: '6mo', interval: '1d' },
  '1Y': { range: '1y', interval: '1d' },
  '5Y': { range: '5y', interval: '1mo' },
} as const;
export type RangeKey = keyof typeof RANGES;

export type HistoryPoint = { t: number; close: number };

/** History for a range. `partial`: the data starts well after the range start (e.g. a fund's month on 1Y). */
export type RangedHistory = { points: HistoryPoint[]; partial: boolean };

const DAY_MS = 86400_000;
/** Calendar length of each chart range. */
export const RANGE_MS: Record<RangeKey, number> = {
  '1D': DAY_MS,
  '1W': 7 * DAY_MS,
  '1M': 31 * DAY_MS,
  '6M': 183 * DAY_MS,
  '1Y': 365 * DAY_MS,
  '5Y': 1826 * DAY_MS,
};
/** Data reaching back at least this share of the range counts as covering it (weekends, holidays). 1Y: ~300 days. */
const COVER = 0.82;

/**
 * True when a series does not reach back far enough for the range. 1D and 1W are never partial:
 * they show the last session(s), which can start more than a day or a week ago.
 */
export function isPartial(points: HistoryPoint[], key: RangeKey, now: number): boolean {
  if (key === '1D' || key === '1W') return false;
  if (!points.length) return true;
  return now - points[0].t < COVER * RANGE_MS[key];
}

/**
 * Cuts a daily series (oldest first) to a range ending `now`. Keeps the last point on or before the range
 * start as the starting value, so the change over the range is right. With fewer than 2 points left
 * (1D on a fund, whose prices are daily), keeps the last 2: the most recent daily move.
 */
export function cutToRange(points: HistoryPoint[], key: RangeKey, now: number): RangedHistory {
  const start = now - RANGE_MS[key];
  let first = points.findIndex((p) => p.t > start);
  if (first === -1) first = points.length;
  let out = points.slice(Math.max(0, first - 1));
  if (out.length < 2) out = points.slice(-2);
  return { points: out, partial: isPartial(out, key, now) };
}

const histCache = new Map<string, { at: number; points: HistoryPoint[] }>();
const HIST_CACHE_MS = 10 * 60_000;

type HistoryResponse = {
  chart: {
    result?: { meta: ChartMeta; timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] | null;
  };
};

/** Closing prices over a range, oldest first, in the quote's display currency (agorot converted to shekels). */
export async function getHistory(symbol: string, key: RangeKey): Promise<HistoryPoint[]> {
  return (await getRangedHistory(symbol, key)).points;
}

/** Like getHistory, plus whether the data covers the whole range (funds: about a month only). */
export async function getRangedHistory(symbol: string, key: RangeKey): Promise<RangedHistory> {
  const sym = symbol.toUpperCase();
  if (isFund(sym)) {
    // Funds: one price a day, about a month of it, whatever the range. One request, cut per range.
    return cutToRange(await fundHistory(sym), key, Date.now());
  }
  const points = await yahooHistory(sym, key);
  return { points, partial: isPartial(points, key, Date.now()) };
}

async function yahooHistory(sym: string, key: RangeKey): Promise<HistoryPoint[]> {
  const cacheKey = `${sym}|${key}`;
  const hit = histCache.get(cacheKey);
  if (hit && Date.now() - hit.at < HIST_CACHE_MS) return hit.points;

  const { range, interval } = RANGES[key];
  let res: Response;
  try {
    res = await fetch(`${BASE}${encodeURIComponent(sym)}?range=${range}&interval=${interval}`, {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    });
  } catch {
    throw new StockError('network');
  }
  if (res.status === 404) throw new StockError('notFound');
  if (!res.ok) throw new StockError('network', `HTTP ${res.status}`);
  const r = ((await res.json()) as HistoryResponse).chart?.result?.[0];
  const ts = r?.timestamp ?? [];
  const closes = r?.indicators?.quote?.[0]?.close ?? [];
  const k = r?.meta.currency === 'ILA' ? 0.01 : 1;
  const points: HistoryPoint[] = [];
  ts.forEach((t, i) => {
    const c = closes[i];
    if (c != null && Number.isFinite(c)) points.push({ t: t * 1000, close: c * k });
  });
  if (points.length < 2) throw new StockError('notFound');
  histCache.set(cacheKey, { at: Date.now(), points });
  return points;
}

/**
 * Daily closes from a date until today, oldest first (agorot converted to shekels). For the
 * benchmark comparison and FX history, which need more than the chart ranges. Cached per day.
 */
export async function getHistorySince(symbol: string, fromMs: number): Promise<HistoryPoint[]> {
  const sym = symbol.toUpperCase();
  // Start a week early so the first cash flow has a close on or before its date.
  const from = Math.floor((fromMs - 7 * 86400_000) / 86400_000) * 86400;
  const cacheKey = `${sym}|since|${from}`;
  const hit = histCache.get(cacheKey);
  if (hit && Date.now() - hit.at < HIST_CACHE_MS) return hit.points;
  let res: Response;
  try {
    res = await fetch(`${BASE}${encodeURIComponent(sym)}?period1=${from}&period2=${Math.floor(Date.now() / 1000)}&interval=1d`, {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    });
  } catch {
    throw new StockError('network');
  }
  if (res.status === 404) throw new StockError('notFound');
  if (!res.ok) throw new StockError('network', `HTTP ${res.status}`);
  const r = ((await res.json()) as HistoryResponse).chart?.result?.[0];
  const ts = r?.timestamp ?? [];
  const closes = r?.indicators?.quote?.[0]?.close ?? [];
  const k = r?.meta.currency === 'ILA' ? 0.01 : 1;
  const points: HistoryPoint[] = [];
  ts.forEach((t, i) => {
    const c = closes[i];
    if (c != null && Number.isFinite(c)) points.push({ t: t * 1000, close: c * k });
  });
  if (points.length < 2) throw new StockError('notFound');
  histCache.set(cacheKey, { at: Date.now(), points });
  return points;
}

/** Last close on or before `t` (series oldest first); the first close if `t` is earlier. */
export function closeAt(points: HistoryPoint[], t: number): number {
  let lo = 0;
  let hi = points.length - 1;
  if (t <= points[0].t) return points[0].close;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (points[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return points[lo].close;
}

export type HoldingSeries = { symbol: string; shares: number; currency: string; points: HistoryPoint[] };

/**
 * Portfolio value over a range, in `cur`, from each holding's closes (oldest first), forward-filled
 * by time bucket (30 minutes on 1D/1W, else a day). Market (non-fund) series set where the chart
 * starts; a fund's older starting price only gives its value at that start. Design decision: every
 * holding counts from the chart start. A holding whose data starts later (a fund's month on 1Y)
 * counts at its first known price until then, so it adds no jump when its data begins.
 * Holdings without data are left out. Throws when fewer than 2 points result.
 */
export function combineHistories(series: HoldingSeries[], range: RangeKey, cur: string, rate: number | null): HistoryPoint[] {
  const size = range === '1D' || range === '1W' ? 1800_000 : DAY_MS;
  const bucket = (t: number) => Math.floor(t / size);
  const withData = series.filter((x) => x.points.length);
  const market = withData.filter((x) => !isFund(x.symbol));
  const lead = market.length ? market : withData;
  const startKey = Math.min(...lead.map((x) => bucket(x.points[0].t)));
  const keys = [...new Set(withData.flatMap((x) => x.points.map((p) => bucket(p.t))))].filter((k) => k >= startKey).sort((a, b) => a - b);
  const state = withData.map((x) => ({ x, i: 0, close: x.points[0].close }));
  const out: HistoryPoint[] = [];
  for (const k of keys) {
    let sum = 0;
    for (const st of state) {
      const pts = st.x.points;
      while (st.i < pts.length && bucket(pts[st.i].t) <= k) st.close = pts[st.i++].close;
      sum += convert(st.close * st.x.shares, st.x.currency, cur, rate);
    }
    out.push({ t: k * size, close: sum });
  }
  if (out.length < 2) throw new Error('no data');
  return out;
}

/** Quotes for many symbols; failures are left out instead of failing the whole batch. */
export async function getQuotes(symbols: string[], force = false): Promise<Record<string, Quote>> {
  const out: Record<string, Quote> = {};
  await Promise.all(
    symbols.map(async (s) => {
      try {
        out[s.toUpperCase()] = await getQuote(s, force);
      } catch {
        // Skip: the caller shows a dash for missing quotes.
      }
    }),
  );
  return out;
}

/** Shekels per dollar (Yahoo symbol ILS=X). */
export async function getUsdIls(): Promise<number | null> {
  try {
    return (await getQuote('ILS=X')).price;
  } catch {
    return null;
  }
}

/** Converts between USD and ILS with a USD/ILS rate. Other currencies pass through unchanged. */
export function convert(v: number, from: string, to: string, usdIls: number | null): number {
  if (from === to || !usdIls) return v;
  if (from === 'USD' && to === 'ILS') return v * usdIls;
  if (from === 'ILS' && to === 'USD') return v / usdIls;
  return v;
}

/** Market overview tiles: indices, the shekel, gold, bitcoin, fear gauge. */
export const MARKET_TILES = ['^GSPC', '^IXIC', '^DJI', '^TA125.TA', 'ILS=X', 'GC=F', 'BTC-USD', '^VIX'] as const;

/** Simple stats over a closing-price series (oldest first). */
export function seriesStats(points: HistoryPoint[]) {
  const closes = points.map((p) => p.close);
  const last = closes[closes.length - 1];
  const first = closes[0];
  const rets = closes.slice(1).map((c, i) => c / closes[i] - 1);
  const mean = rets.reduce((a, b) => a + b, 0) / Math.max(1, rets.length);
  const sd = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, rets.length - 1));
  const tail = closes.slice(-50);
  const avg50 = tail.reduce((a, b) => a + b, 0) / tail.length;
  let peak = closes[0];
  let maxDrawdown = 0;
  for (const c of closes) {
    peak = Math.max(peak, c);
    maxDrawdown = Math.min(maxDrawdown, c / peak - 1);
  }
  return {
    change: first ? last / first - 1 : 0,
    /** Daily volatility annualized (252 trading days). */
    volatility: sd * Math.sqrt(252),
    aboveAvg50: last >= avg50,
    avg50,
    maxDrawdown,
  };
}

/**
 * Yearly stats for a side-by-side comparison: null when the history does not cover about a year
 * (a fund's month), so its return, volatility and worst drop are not compared with another's year.
 */
export function yearlyStats(h: RangedHistory): ReturnType<typeof seriesStats> | null {
  return !h.partial && h.points.length > 2 ? seriesStats(h.points) : null;
}

/** The calmer of two over a year, or null when either side lacks a full year (no like-for-like answer). */
export function calmerOf<T>(a: { key: T; h: RangedHistory }, b: { key: T; h: RangedHistory }): T | null {
  const sa = yearlyStats(a.h);
  const sb = yearlyStats(b.h);
  if (!sa || !sb) return null;
  return sa.volatility <= sb.volatility ? a.key : b.key;
}
