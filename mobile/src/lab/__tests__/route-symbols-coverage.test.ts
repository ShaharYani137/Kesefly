import { describe, expect, it } from 'vitest';

import rows from '@/data/tase-securities.json';
import { routeSymbol } from '@/engine/route-params';
import * as U from '@/lab/universes';

/** Every symbol the app can navigate to must survive the route guard (P-204 QA). */
const routable = (sym: string) => routeSymbol(encodeURIComponent(sym)) === sym.toUpperCase();

describe('route guard keeps real symbols', () => {
  it('accepts every Tel Aviv security in the bundled list (search results, CSV import)', () => {
    const bad = (rows as string[][]).map((r) => r[1]).filter((s) => !routable(s));
    expect(bad).toEqual([]);
  });

  it('accepts every lab universe symbol', () => {
    const lists = Object.values(U).filter((v): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string'));
    const bad = lists.flat().filter((s) => !routable(s));
    expect(bad).toEqual([]);
  });

  it('accepts Yahoo symbol shapes the search can return', () => {
    const yahoo = ['^GSPC', '^TA125.TA', 'BRK-B', 'EURUSD=X', 'ES=F', '0700.HK', '0P0000XVCU.L', 'RDS.A', 'M&M.NS', 'J&KBANK.NS'];
    expect(yahoo.filter((s) => !routable(s))).toEqual([]);
  });

  it('accepts lower-case input and already-decoded params', () => {
    expect(routeSymbol(' teva.ta ')).toBe('TEVA.TA');
    expect(routeSymbol('^GSPC')).toBe('^GSPC');
    expect(routeSymbol('1159250.TA')).toBe('1159250.TA');
  });
});
