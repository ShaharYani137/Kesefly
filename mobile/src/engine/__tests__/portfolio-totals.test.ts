import { describe, expect, it } from 'vitest';

import { portfolioTotals, type TotalsRowIn } from '@/engine/positions';

const row = (o: Partial<TotalsRowIn>): TotalsRowIn => ({
  shares: 0,
  value: 0,
  cost: 0,
  day: 0,
  realized: 0,
  dividends: 0,
  fees: 0,
  invested: 0,
  quoted: false,
  ...o,
});

describe('portfolioTotals (P-166)', () => {
  it('sums quoted open positions as before', () => {
    const t = portfolioTotals([
      row({ shares: 10, value: 1200, cost: 1000, day: 15, invested: 1000, fees: 5, quoted: true }),
      row({ shares: 5, value: 450, cost: 500, day: -5, invested: 500, quoted: true }),
    ]);
    expect(t).toEqual({ total: 1650, cost: 1500, day: 10, realized: 0, income: 0, fees: 5, gain: 150, invested: 1500, priced: true });
  });

  it('shows no loss and no value when no held share has a quote (offline)', () => {
    const t = portfolioTotals([
      row({ shares: 10, cost: 1000, invested: 1000 }),
      row({ shares: 3, cost: 300, invested: 300 }),
    ]);
    expect(t.priced).toBe(false);
    expect(t.total).toBe(0);
    expect(t.cost).toBe(0);
    expect(t.gain).toBe(0);
    expect(t.invested).toBe(0);
  });

  it('leaves an unquoted holding out of cost and the gain-% base when others are quoted', () => {
    const t = portfolioTotals([
      row({ shares: 10, value: 1100, cost: 1000, invested: 1000, quoted: true }),
      row({ shares: 4, cost: 800, invested: 800 }),
    ]);
    expect(t.priced).toBe(true);
    expect(t.total).toBe(1100);
    expect(t.cost).toBe(1000);
    expect(t.gain).toBe(100);
    expect(t.invested).toBe(1000);
  });

  it('keeps realized profit, dividends and the sold-share base of an unquoted partly sold holding', () => {
    // Bought 10 for 1000, sold 6 for 900: realized 300, 4 held at cost 400, no quote now.
    const t = portfolioTotals([row({ shares: 4, cost: 400, invested: 1000, realized: 300, dividends: 20, fees: 4 })]);
    expect(t.priced).toBe(false);
    expect(t.realized).toBe(300);
    expect(t.income).toBe(20);
    expect(t.fees).toBe(4);
    expect(t.gain).toBe(320);
    expect(t.invested).toBe(600);
  });

  it('counts fully sold symbols the same with or without a quote', () => {
    const sold = { shares: 0, invested: 1000, realized: 250, dividends: 30, fees: 10 };
    const a = portfolioTotals([row({ ...sold, quoted: false })]);
    const b = portfolioTotals([row({ ...sold, quoted: true })]);
    expect(a).toEqual(b);
    expect(a).toEqual({ total: 0, cost: 0, day: 0, realized: 250, income: 30, fees: 10, gain: 280, invested: 1000, priced: true });
  });

  it('is priced with no rows at all', () => {
    expect(portfolioTotals([]).priced).toBe(true);
  });
});
