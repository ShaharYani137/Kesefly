/**
 * Live portfolio numbers, in the user's currency (USD or ILS), using the live USD/ILS rate.
 * Shared by the Stocks tab, the stock page and Home.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

import { bySymbol, position } from '@/engine/positions';
import { combineHistories, convert, getHistory, getQuotes, getUsdIls, type HistoryPoint, type Quote, type RangeKey } from '@/engine/stocks';

import { type Dividend, type Holding, type Sale, useApp } from './app-store';

export type PositionRow = {
  symbol: string;
  shares: number;
  /** Average buy price per share, in the stock's currency. */
  avgCost: number;
  quote?: Quote;
  /** In the user's currency. */
  value: number;
  /** Cost basis of the shares held now, fees included. */
  cost: number;
  day: number;
  /** Profit locked in by sales, dividends after tax, and all fees paid (user's currency). */
  realized: number;
  dividends: number;
  fees: number;
  /** Unrealized + realized + dividends (user's currency). */
  gain: number;
  weight: number;
  ids: string[];
};

/** Currency of a symbol before its quote arrives: Tel Aviv (incl. funds) is ILS, the rest USD. */
export const guessCurrency = (symbol: string) => (symbol.endsWith('.TA') ? 'ILS' : 'USD');

export function usePortfolio(extraSymbols: string[] = []) {
  const { holdings, sales, dividends, profile } = useApp();
  const cur = profile.currency;
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [rate, setRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [failed, setFailed] = useState(false);

  const extraKey = extraSymbols.join(',');
  const symbols = useMemo(
    () => [...new Set([...holdings.map((h) => h.symbol), ...sales.map((x) => x.symbol), ...extraKey.split(',').filter(Boolean)])],
    [holdings, sales, extraKey],
  );

  const fetchAll = useCallback((force: boolean) => Promise.all([getQuotes(symbols, force), getUsdIls()]), [symbols]);
  const apply = useCallback(
    ([q, r]: [Record<string, Quote>, number | null]) => {
      setQuotes(q);
      setRate(r);
      setFailed(symbols.length > 0 && Object.keys(q).length === 0);
      setUpdated(new Date());
      setLoading(false);
    },
    [symbols],
  );

  useEffect(() => {
    let alive = true;
    fetchAll(false).then((d) => alive && apply(d));
    return () => {
      alive = false;
    };
  }, [fetchAll, apply]);

  const refresh = () => {
    setLoading(true);
    fetchAll(true).then(apply);
  };

  const all = useMemo(() => groupRows(holdings, sales, dividends, quotes, cur, rate), [holdings, sales, dividends, quotes, cur, rate]);
  // Open positions only; fully sold symbols still count in realized / dividends / fees.
  const rows = useMemo(() => {
    const open = all.filter((r) => r.shares > 0);
    const sum = open.reduce((a, r) => a + r.value, 0);
    return open.map((r) => ({ ...r, weight: sum ? r.value / sum : 0 }));
  }, [all]);
  const total = rows.reduce((a, r) => a + r.value, 0);
  const cost = rows.reduce((a, r) => a + r.cost, 0);
  const day = rows.reduce((a, r) => a + r.day, 0);
  const realized = all.reduce((a, r) => a + r.realized, 0);
  const income = all.reduce((a, r) => a + r.dividends, 0);
  const fees = all.reduce((a, r) => a + r.fees, 0);
  /** Total gain: unrealized on held shares + realized from sales + dividends. Fees are already inside cost and realized. */
  const gain = total - cost + realized + income;
  /** Base for the gain %: cost of held shares plus cost of shares already sold. */
  const invested = all.reduce((a, r) => a + r.invested, 0);

  /** Portfolio value over a range, in the user's currency (see combineHistories: every holding counts from the chart start). */
  const history = useCallback(
    async (range: RangeKey): Promise<HistoryPoint[]> => {
      const series = await Promise.all(
        rows.map(async (r) => ({
          symbol: r.symbol,
          shares: r.shares,
          currency: r.quote?.currency ?? 'USD',
          points: await getHistory(r.symbol, range).catch(() => [] as HistoryPoint[]),
        })),
      );
      return combineHistories(series, range, cur, rate);
    },
    [rows, cur, rate],
  );

  return { rows, all, total, cost, day, realized, income, fees, gain, invested, cur, rate, quotes, loading, updated, failed, refresh, history };
}

function groupRows(
  holdings: Holding[],
  sales: Sale[],
  dividends: Dividend[],
  quotes: Record<string, Quote>,
  cur: string,
  rate: number | null,
): (PositionRow & { invested: number })[] {
  const lots = bySymbol(holdings);
  const sold = bySymbol(sales);
  const divs = bySymbol(dividends);
  const symbols = new Set([...lots.keys(), ...sold.keys(), ...divs.keys()]);
  const out: (PositionRow & { invested: number })[] = [];
  for (const symbol of symbols) {
    const q = quotes[symbol];
    const qc = q?.currency ?? guessCurrency(symbol);
    const myLots = lots.get(symbol) ?? [];
    const p = position(myLots, sold.get(symbol) ?? [], divs.get(symbol) ?? []);
    const conv = (v: number) => convert(v, qc, cur, rate);
    const value = q ? conv(q.price * p.shares) : 0;
    const cost = conv(p.cost);
    const realized = conv(p.realized);
    const dividends = conv(p.dividends);
    // Money put in: every purchase plus its fee.
    const invested = conv(myLots.reduce((a, l) => a + l.shares * l.buyPrice + (l.fee ?? 0), 0));
    out.push({
      symbol,
      shares: p.shares,
      avgCost: p.avgCost,
      quote: q,
      value,
      cost,
      day: q ? conv(q.change * p.shares) : 0,
      realized,
      dividends,
      fees: conv(p.fees),
      gain: (q ? value - cost : 0) + realized + dividends,
      invested,
      weight: 0,
      ids: myLots.map((l) => l.id),
    });
  }
  return out.sort((a, b) => b.value - a.value);
}
