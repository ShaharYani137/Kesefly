import { describe, expect, it } from 'vitest';

import { portfolioChartKey } from '@/engine/stocks';

const rows = [
  { symbol: 'AAPL', shares: 3 },
  { symbol: 'TEVA.TA', shares: 10 },
];

describe('portfolio chart cache key', () => {
  it('is the same for the same holdings, currency and rate', () => {
    expect(portfolioChartKey(rows, 'ILS', 3.7)).toBe(portfolioChartKey([...rows], 'ILS', 3.7));
  });
  it('changes when the display currency changes', () => {
    expect(portfolioChartKey(rows, 'ILS', 3.7)).not.toBe(portfolioChartKey(rows, 'USD', 3.7));
  });
  it('changes when the rate changes, or arrives', () => {
    expect(portfolioChartKey(rows, 'ILS', 3.7)).not.toBe(portfolioChartKey(rows, 'ILS', 3.65));
    expect(portfolioChartKey(rows, 'ILS', null)).not.toBe(portfolioChartKey(rows, 'ILS', 3.7));
  });
  it('ignores float noise below 4 decimals', () => {
    expect(portfolioChartKey(rows, 'ILS', 3.70000001)).toBe(portfolioChartKey(rows, 'ILS', 3.7));
  });
  it('still changes when the holdings change', () => {
    expect(portfolioChartKey(rows, 'ILS', 3.7)).not.toBe(portfolioChartKey([{ symbol: 'AAPL', shares: 4 }], 'ILS', 3.7));
  });
});
