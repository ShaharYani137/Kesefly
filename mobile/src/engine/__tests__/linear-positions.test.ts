/**
 * P-175: bySymbol groups with push, the Israeli average-cost replay drops lots after a full
 * sell-out, and IBKR withholding rows attach through a lookup. Each must give exactly the
 * same output as the old code, which is copied below as the reference.
 */
import { describe, expect, it } from 'vitest';

import { parseImport } from '@/engine/csv-import';
import { bySymbol, type DividendIn, type LotIn, position, type SaleIn } from '@/engine/positions';
import {
  IL_DIVIDEND_RATE,
  IL_GAINS_RATE,
  type GainSplit,
  type SymbolTax,
  type TaxInput,
  type TaxReport,
  type TaxRules,
  taxOn,
  taxReport,
  US_DEFAULT_WITHHOLDING,
  US_TREATY_WITHHOLDING,
} from '@/engine/tax';
import type { Country } from '@/engine/types';

// ---------- Reference: the code before P-175 ----------

function refBySymbol<T extends { symbol: string }>(items: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of items) {
    const k = x.symbol.toUpperCase();
    m.set(k, [...(m.get(k) ?? []), x]);
  }
  return m;
}

const YEAR_MS = 365 * 86400_000;
const add = (a: GainSplit, b: GainSplit): GainSplit => ({ short: a.short + b.short, long: a.long + b.long });
const ZERO: GainSplit = { short: 0, long: 0 };
type OpenLot = { shares: number; cost: number; date?: string };
type RealizedSale = { date?: string; split: GainSplit };

function refIsLong(buy?: string, sell?: string | number): boolean {
  if (!buy) return true;
  const end = typeof sell === 'number' ? sell : sell ? Date.parse(sell) : Date.now();
  return end - Date.parse(buy) > YEAR_MS;
}

function refReplay(lots: LotIn[], sales: SaleIn[], country: Country): { open: OpenLot[]; realized: RealizedSale[] } {
  type E = { buy?: LotIn; sell?: SaleIn; at: string; i: number };
  const events: E[] = [
    ...lots.map((buy, i) => ({ buy, at: buy.date ?? '', i })),
    ...sales.map((sell, i) => ({ sell, at: sell.date ?? '', i: 1e6 + i })),
  ];
  events.sort((a, b) => (a.at === b.at ? a.i - b.i : a.at < b.at ? -1 : 1));
  const open: OpenLot[] = [];
  const realized: RealizedSale[] = [];
  for (const e of events) {
    if (e.buy) {
      open.push({ shares: e.buy.shares, cost: e.buy.shares * e.buy.buyPrice + (e.buy.fee ?? 0), date: e.buy.date });
      continue;
    }
    const s = e.sell!;
    const held = open.reduce((a, l) => a + l.shares, 0);
    const n = Math.min(s.shares, held);
    const proceeds = s.shares * s.price - (s.fee ?? 0);
    if (country === 'IL') {
      const cost = open.reduce((a, l) => a + l.cost, 0);
      const avg = held ? cost / held : 0;
      const k = held ? 1 - n / held : 0;
      for (const l of open) {
        l.shares *= k;
        l.cost *= k;
      }
      realized.push({ date: s.date, split: { short: 0, long: proceeds - avg * n } });
    } else {
      let left = n;
      const split: GainSplit = { short: 0, long: 0 };
      const per = s.shares ? proceeds / s.shares : 0;
      while (left > 1e-9 && open.length) {
        const l = open[0];
        const take = Math.min(left, l.shares);
        const cost = l.shares ? (l.cost * take) / l.shares : 0;
        const long = refIsLong(l.date, s.date);
        split[long ? 'long' : 'short'] += per * take - cost;
        l.cost -= cost;
        l.shares -= take;
        left -= take;
        if (l.shares < 1e-9) open.shift();
      }
      if (s.shares > n) split.short += per * (s.shares - n);
      realized.push({ date: s.date, split });
    }
  }
  return { open: open.filter((l) => l.shares > 1e-9), realized };
}

function refTaxReport(input: TaxInput): TaxReport {
  const { rules, year, conv } = input;
  const now = input.now ?? Date.now();
  const lots = refBySymbol(input.lots);
  const sales = refBySymbol(input.sales);
  const divs = refBySymbol(input.dividends);
  const prefix = `${year}-`;
  let realizedSplit = ZERO;
  let gains = 0;
  let losses = 0;
  let count = 0;
  let undatedSales = 0;
  const positions: { symbol: string; open: OpenLot[] }[] = [];
  for (const symbol of new Set([...lots.keys(), ...sales.keys()])) {
    const r = refReplay(lots.get(symbol) ?? [], sales.get(symbol) ?? [], rules.country);
    for (const sale of r.realized) {
      if (!sale.date) {
        undatedSales++;
        continue;
      }
      if (!sale.date.startsWith(prefix)) continue;
      const split = { short: conv(sale.split.short, symbol), long: conv(sale.split.long, symbol) };
      const total = split.short + split.long;
      if (total >= 0) gains += total;
      else losses += total;
      realizedSplit = add(realizedSplit, split);
      count++;
    }
    if (r.open.length) positions.push({ symbol, open: r.open });
  }
  const baseTax = taxOn(realizedSplit, rules);
  const open: SymbolTax[] = [];
  let allSplit = realizedSplit;
  for (const { symbol, open: lotsOpen } of positions) {
    const price = input.prices[symbol];
    if (price === undefined) continue;
    let split = ZERO;
    let longSoon: SymbolTax['longSoon'];
    for (const l of lotsOpen) {
      const g = conv(l.shares * price - l.cost, symbol);
      const long = rules.country === 'IL' || refIsLong(l.date, now);
      split = add(split, long ? { short: 0, long: g } : { short: g, long: 0 });
      if (!long && g > 0 && l.date) {
        const at = Date.parse(l.date) + YEAR_MS + 86400_000;
        const days = Math.ceil((at - now) / 86400_000);
        const saves = g * (rules.usShort - rules.usLong);
        if (!longSoon || days < longSoon.days) longSoon = { date: new Date(at).toISOString().slice(0, 10), days, shares: l.shares, saves };
      }
    }
    allSplit = add(allSplit, split);
    open.push({
      symbol,
      shares: lotsOpen.reduce((a, l) => a + l.shares, 0),
      gain: split.short + split.long,
      split,
      taxIfSold: taxOn(add(realizedSplit, split), rules) - baseTax,
      longSoon,
    });
  }
  open.sort((a, b) => b.gain - a.gain);
  const offsets =
    baseTax > 0
      ? open
          .filter((p) => p.gain < 0)
          .map((p) => ({ symbol: p.symbol, loss: p.gain, saves: -p.taxIfSold }))
          .filter((o) => o.saves > 0.5)
          .sort((a, b) => b.saves - a.saves)
      : [];
  let gross = 0;
  let withheld = 0;
  let due = 0;
  const w8ben: string[] = [];
  const divRate = rules.country === 'IL' ? IL_DIVIDEND_RATE : rules.usLong;
  for (const [symbol, list] of divs) {
    const mine = list.filter((d) => d.date?.startsWith(prefix));
    if (!mine.length) continue;
    const g = mine.reduce((a, d) => a + d.amount, 0);
    const w = mine.reduce((a, d) => a + (d.tax ?? 0), 0);
    gross += conv(g, symbol);
    withheld += conv(w, symbol);
    due += Math.max(0, conv(g * divRate - w, symbol));
    const usListed = !symbol.endsWith('.TA');
    if (rules.country === 'IL' && usListed && g > 0 && w / g > (US_TREATY_WITHHOLDING + US_DEFAULT_WITHHOLDING) / 2) w8ben.push(symbol);
  }
  return {
    rules,
    year,
    realized: { gains, losses, net: realizedSplit.short + realizedSplit.long, split: realizedSplit, tax: baseTax, count },
    undatedSales,
    open,
    taxIfSoldAll: taxOn(allSplit, rules) - baseTax,
    offsets,
    dividends: { gross, withheld, due, w8ben },
  };
}

// ---------- Deterministic fixture ----------

type Sym = { symbol: string };

/** ~2,000 trades over 5 symbols (mixed case), with full sell-outs, re-buys, odd lots and undated rows. */
function fixture(seed = 175) {
  let x = seed;
  const rnd = () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
  const symbols = ['AAPL', 'msft', 'TEVA.TA', 'Voo', 'NVDA'];
  const lots: (LotIn & Sym)[] = [];
  const sales: (SaleIn & Sym)[] = [];
  const dividends: (DividendIn & Sym)[] = [];
  const held = new Map<string, number>();
  let day = Date.UTC(2023, 0, 2);
  for (let t = 0; t < 2000; t++) {
    day += Math.floor(rnd() * 2) * 86400_000;
    const symbol = symbols[Math.floor(rnd() * symbols.length)];
    const key = symbol.toUpperCase();
    const date = rnd() < 0.03 ? undefined : new Date(day).toISOString().slice(0, 10);
    const price = Math.round((20 + rnd() * 300) * 100) / 100;
    const fee = rnd() < 0.5 ? Math.round(rnd() * 500) / 100 : undefined;
    const h = held.get(key) ?? 0;
    const r = rnd();
    if (h <= 0 || r < 0.5) {
      // Whole shares, quarter shares, or awkward decimals (float dust on sell-out).
      const kind = rnd();
      const shares = kind < 0.6 ? 1 + Math.floor(rnd() * 50) : kind < 0.85 ? Math.floor(rnd() * 40 + 1) / 4 : Math.round(rnd() * 1000) / 10 + 0.1;
      lots.push({ symbol, shares, buyPrice: price, date, fee });
      held.set(key, h + shares);
    } else if (r < 0.7) {
      // Sell everything, then the symbol is re-bought later.
      sales.push({ symbol, shares: h, price, date, fee });
      held.set(key, 0);
    } else if (r < 0.97) {
      const shares = Math.max(0.25, Math.floor(h * rnd() * 4) / 4);
      const n = Math.min(shares, h);
      sales.push({ symbol, shares: n, price, date, fee });
      held.set(key, h - n);
    } else {
      // Entry error: more than held.
      sales.push({ symbol, shares: h + 3, price, date, fee });
      held.set(key, 0);
    }
    if (rnd() < 0.05) dividends.push({ symbol, amount: Math.round(rnd() * 5000) / 100, tax: rnd() < 0.5 ? Math.round(rnd() * 1500) / 100 : undefined, date });
  }
  return { lots, sales, dividends };
}

const conv = (v: number, symbol: string) => (symbol.endsWith('.TA') ? v : v * 3.65);
const prices: Record<string, number | undefined> = { AAPL: 190.5, MSFT: 410.25, 'TEVA.TA': 52.3, VOO: 480 };
const IL: TaxRules = { country: 'IL', usShort: 0.32, usLong: 0.15 };
const US: TaxRules = { country: 'US', usShort: 0.32, usLong: 0.15 };
const NOW = Date.UTC(2026, 11, 3);

describe('P-175 linear position grouping and tax replay', () => {
  const f = fixture();

  it('builds a fixture of about 2,000 trades with sell-outs and re-buys', () => {
    expect(f.lots.length + f.sales.length).toBe(2000);
    expect(f.sales.length).toBeGreaterThan(300);
  });

  it('bySymbol keeps the same keys, order and items', () => {
    for (const list of [f.lots, f.sales, f.dividends] as { symbol: string }[][]) {
      const got = [...bySymbol(list)];
      const want = [...refBySymbol(list)];
      expect(got.map(([k]) => k)).toEqual(want.map(([k]) => k));
      got.forEach(([, items], i) => {
        expect(items.length).toBe(want[i][1].length);
        items.forEach((it, j) => expect(it).toBe(want[i][1][j]));
      });
    }
  });

  it('per-symbol positions (what groupRows and the widgets build) are unchanged', () => {
    const [l, s, d] = [bySymbol(f.lots), bySymbol(f.sales), bySymbol(f.dividends)];
    const [rl, rs, rd] = [refBySymbol(f.lots), refBySymbol(f.sales), refBySymbol(f.dividends)];
    for (const symbol of new Set([...rl.keys(), ...rs.keys(), ...rd.keys()])) {
      expect(position(l.get(symbol) ?? [], s.get(symbol) ?? [], d.get(symbol) ?? [])).toEqual(
        position(rl.get(symbol) ?? [], rs.get(symbol) ?? [], rd.get(symbol) ?? []),
      );
    }
  });

  it('taxReport gives exactly the old result for every year and both countries', () => {
    for (const rules of [IL, US]) {
      for (const year of [2023, 2024, 2025]) {
        // Fresh copies: neither side may see lots the other replay mutated.
        const input = (): TaxInput => ({ ...fixture(), prices, conv, rules, year, now: NOW });
        const got = taxReport(input());
        expect(got).toEqual(refTaxReport(input()));
        expect(got.realized.count).toBeGreaterThan(0);
      }
    }
  });

  it('Israel: a re-buy after a full sell-out is costed on its own', () => {
    const r = taxReport({
      lots: [
        { symbol: 'X', shares: 10, buyPrice: 100, date: '2026-01-02' },
        { symbol: 'X', shares: 5, buyPrice: 200, date: '2026-03-02' },
      ],
      sales: [
        { symbol: 'X', shares: 10, price: 150, date: '2026-02-02' },
        { symbol: 'X', shares: 5, price: 260, date: '2026-04-02' },
      ],
      dividends: [],
      prices: { X: 300 },
      conv: (v) => v,
      rules: IL,
      year: 2026,
      now: NOW,
    });
    expect(r.realized.net).toBe(500 + 300);
    expect(r.realized.tax).toBe(800 * IL_GAINS_RATE);
    expect(r.open).toEqual([]);
  });
});

describe('P-175 IBKR withholding lookup', () => {
  it('attaches withholding to the first dividend with the same symbol and date', () => {
    const csv = [
      'Dividends,Header,Currency,Date,Description,Amount',
      'Dividends,Data,USD,2026-03-01,AAPL(US0378331005) Cash Dividend,10',
      'Dividends,Data,USD,2026-03-01,AAPL(US0378331005) Cash Dividend,5',
      'Dividends,Data,USD,2026-04-01,AAPL(US0378331005) Cash Dividend,7',
      'Dividends,Data,USD,2026-03-01,MSFT(US5949181045) Cash Dividend,4',
      'Withholding Tax,Header,Currency,Date,Description,Amount',
      'Withholding Tax,Data,USD,2026-03-01,AAPL(US0378331005) - US Tax,-2.5',
      'Withholding Tax,Data,USD,2026-03-01,AAPL(US0378331005) - US Tax,-0.5',
      'Withholding Tax,Data,USD,2026-04-01,AAPL(US0378331005) - US Tax,-1.75',
      'Withholding Tax,Data,USD,2026-05-01,MSFT(US5949181045) - US Tax,-1',
    ].join('\n');
    const r = parseImport(csv);
    expect(r.format).toBe('ibkr');
    expect(r.rows.map((x) => [x.symbol, x.date, x.amount, x.tax])).toEqual([
      ['AAPL', '2026-03-01', 10, 3],
      ['AAPL', '2026-03-01', 5, 0],
      ['AAPL', '2026-04-01', 7, 1.75],
      ['MSFT', '2026-03-01', 4, 0],
    ]);
  });
});
