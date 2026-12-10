import { afterEach, describe, expect, it, vi } from 'vitest';

import { getEvents, getSymbolNews } from '@/engine/news';

/** Mocked fetch: RSS feeds return an empty channel, Yahoo search returns no stories. Records every URL. */
function mockFetch() {
  const urls: string[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    urls.push(url);
    if (url.includes('finance.yahoo.com/v1/finance/search')) return new Response(JSON.stringify({ news: [] }), { status: 200 });
    return new Response('<rss><channel></channel></rss>', { status: 200 });
  });
  vi.stubGlobal('fetch', fn);
  return urls;
}

const yahooQueries = (urls: string[]) =>
  urls.filter((u) => u.includes('finance.yahoo.com/v1/finance/search')).map((u) => decodeURIComponent(new URL(u).searchParams.get('q') ?? ''));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('news: Israeli funds skip Yahoo (P-254)', () => {
  it('getEvents gives the ticker-news slots to shares, not funds', async () => {
    const urls = mockFetch();
    const funds = ['5117957.TA', '5122510.TA', '1183441.TA', '5130661.TA'];
    const stocks = ['AAPL', 'TEVA.TA', 'NVDA', 'MSFT', 'GOOG', 'AMZN', 'META'];
    await getEvents({ symbols: [...funds, '^GSPC', ...stocks], lang: 'en', force: true });
    const q = yahooQueries(urls);
    expect(q).toEqual(stocks.slice(0, 6));
    for (const f of funds) expect(urls.some((u) => u.includes(f) || u.includes(f.replace('.TA', '')))).toBe(false);
  });

  it('getSymbolNews returns [] for a fund without any network call', async () => {
    const urls = mockFetch();
    expect(await getSymbolNews('5117957.TA')).toEqual([]);
    expect(urls).toEqual([]);
  });

  it('getSymbolNews still searches Yahoo for shares, with the US fallback for .TA', async () => {
    const urls = mockFetch();
    expect(await getSymbolNews('TEVA.TA')).toEqual([]);
    expect(yahooQueries(urls)).toEqual(['TEVA.TA', 'TEVA']);
  });
});
