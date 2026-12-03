/**
 * Position math for one symbol from its purchases, sales and dividends, in the stock's own
 * currency. Pure: shared by the app (state/portfolio.ts) and the home-screen widget.
 *
 * Method: average cost. Purchases add shares and cost (buy fees are part of the cost, as
 * Israeli tax rules count them). A sale removes shares at the current average cost; the
 * difference to the sale proceeds (minus the sale fee) is realized profit. Events run in date
 * order; records without a date count as the oldest, in the order they were entered.
 */

export type LotIn = { shares: number; buyPrice: number; date?: string; fee?: number };
export type SaleIn = { shares: number; price: number; date?: string; fee?: number };
export type DividendIn = { amount: number; tax?: number; date?: string };

export type Position = {
  /** Shares held now (purchases minus sales). */
  shares: number;
  /** Average cost per held share, fees included. 0 when nothing is held. */
  avgCost: number;
  /** Cost basis of the held shares. */
  cost: number;
  /** Profit or loss locked in by sales, after sale fees. */
  realized: number;
  /** Dividends received after tax withheld. */
  dividends: number;
  /** All buy and sell fees paid. */
  fees: number;
  /** Total shares sold. */
  sold: number;
};

type Event = { kind: 'buy'; at: string; i: number; lot: LotIn } | { kind: 'sell'; at: string; i: number; sale: SaleIn };

export function position(lots: LotIn[], sales: SaleIn[] = [], dividends: DividendIn[] = []): Position {
  const events: Event[] = [
    ...lots.map((lot, i) => ({ kind: 'buy' as const, at: lot.date ?? '', i, lot })),
    ...sales.map((sale, i) => ({ kind: 'sell' as const, at: sale.date ?? '', i: 1e6 + i, sale })),
  ];
  // Same day: buys before sells, so a same-day round trip has shares to sell.
  events.sort((a, b) => (a.at === b.at ? a.i - b.i : a.at < b.at ? -1 : 1));

  let shares = 0;
  let cost = 0;
  let realized = 0;
  let fees = 0;
  let sold = 0;
  for (const e of events) {
    if (e.kind === 'buy') {
      const fee = e.lot.fee ?? 0;
      shares += e.lot.shares;
      cost += e.lot.shares * e.lot.buyPrice + fee;
      fees += fee;
    } else {
      const fee = e.sale.fee ?? 0;
      // Selling more than held (data entry error): only the held shares carry a cost.
      const n = Math.min(e.sale.shares, shares);
      const avg = shares ? cost / shares : 0;
      realized += e.sale.shares * e.sale.price - fee - avg * n;
      cost -= avg * n;
      shares -= n;
      fees += fee;
      sold += e.sale.shares;
    }
  }
  const div = dividends.reduce((a, d) => a + d.amount - (d.tax ?? 0), 0);
  // Float dust after selling everything.
  if (shares < 1e-9) {
    shares = 0;
    cost = 0;
  }
  return { shares, avgCost: shares ? cost / shares : 0, cost, realized, dividends: div, fees, sold };
}

/** Records of one symbol, grouped. */
export function bySymbol<T extends { symbol: string }>(items: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of items) {
    const k = x.symbol.toUpperCase();
    m.set(k, [...(m.get(k) ?? []), x]);
  }
  return m;
}

/**
 * Net open positions as one line per symbol (shares held, average cost), for code that only
 * understands simple holdings (the chat assistant). Fully sold symbols are left out.
 */
export function netHoldings(
  lots: (LotIn & { symbol: string })[],
  sales: (SaleIn & { symbol: string })[],
): { symbol: string; shares: number; buyPrice: number }[] {
  const l = bySymbol(lots);
  const s = bySymbol(sales);
  const out: { symbol: string; shares: number; buyPrice: number }[] = [];
  for (const [symbol, mine] of l) {
    const p = position(mine, s.get(symbol) ?? []);
    if (p.shares > 0) out.push({ symbol, shares: p.shares, buyPrice: p.avgCost });
  }
  return out;
}

/** One symbol's numbers in the user's currency, as the portfolio aggregates them. */
export type TotalsRowIn = {
  shares: number;
  /** Market value of the held shares; 0 without a quote. */
  value: number;
  /** Cost basis of the held shares. */
  cost: number;
  /** Today's change on the held shares; 0 without a quote. */
  day: number;
  realized: number;
  dividends: number;
  fees: number;
  /** Every purchase plus its fee (held and sold shares). */
  invested: number;
  /** Whether a live quote exists for the symbol. */
  quoted: boolean;
};

export type PortfolioTotals = {
  /** Value of the quoted open positions. */
  total: number;
  /** Cost basis of the quoted open positions only. */
  cost: number;
  day: number;
  realized: number;
  income: number;
  fees: number;
  /** Unrealized gain on quoted held shares + realized from sales + dividends. */
  gain: number;
  /** Base for the gain %: cost of quoted held shares plus cost of shares already sold. */
  invested: number;
  /**
   * False when shares are held but none of them has a quote (offline, or quotes not loaded yet):
   * value, day change and gain are then unknown and should show "—", not 0 / −100%.
   */
  priced: boolean;
};

/**
 * Portfolio totals from per-symbol rows. A held symbol without a quote has no market value, so
 * its held-share cost is left out of both the cost and the gain-% base (otherwise it reads as a
 * 100% loss). Realized profit, dividends and fees count for every symbol, quoted or not.
 */
export function portfolioTotals(rows: TotalsRowIn[]): PortfolioTotals {
  let total = 0;
  let cost = 0;
  let day = 0;
  let realized = 0;
  let income = 0;
  let fees = 0;
  let invested = 0;
  let open = 0;
  let quotedOpen = 0;
  for (const r of rows) {
    realized += r.realized;
    income += r.dividends;
    fees += r.fees;
    const held = r.shares > 0;
    if (held) open++;
    if (held && r.quoted) {
      quotedOpen++;
      total += r.value;
      cost += r.cost;
      day += r.day;
      invested += r.invested;
    } else {
      // Fully sold, or held without a quote: only the sold shares' cost is a known base.
      invested += held ? r.invested - r.cost : r.invested;
    }
  }
  return { total, cost, day, realized, income, fees, gain: total - cost + realized + income, invested, priced: open === 0 || quotedOpen > 0 };
}
