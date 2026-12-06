/**
 * Guards for route params that arrive from outside the app (kesefly:// links, notification
 * taps, the helper's links). A crafted link must land on the screen's not-found state, never
 * crash the app. Pure functions, no React Native, so they are unit-tested.
 */

/**
 * Ticker shapes the app uses: AAPL, TEVA.TA, 1159250.TA, ^TA125.TA, BTC-USD, ILS=X, GC=F, M&M.NS
 * and Tel Aviv dollar bonds such as EL-38$-I.TA. Symbols reach fetch URLs only through
 * encodeURIComponent, so "&" and "$" cannot split a query.
 */
const SYMBOL_RE = /^[A-Z0-9^][A-Z0-9.^=&$-]{0,19}$/;

/** decodeURIComponent that returns null instead of throwing (URIError on "%", "100%25" and so on). */
export function safeDecode(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

/** True for an upper-case ticker in a shape the app knows. */
export function isSymbol(text: string): boolean {
  return SYMBOL_RE.test(text);
}

/**
 * Route `symbol` param → upper-case ticker, or null when it is missing, cannot be decoded or is
 * not a ticker. Expo Router decodes the param once; callers encode with encodeURIComponent, so
 * one more decode is kept for links that arrive double-encoded.
 */
export function routeSymbol(raw: string | string[] | undefined): string | null {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (typeof first !== 'string') return null;
  const decoded = safeDecode(first);
  if (decoded === null) return null;
  const symbol = decoded.trim().toUpperCase();
  return isSymbol(symbol) ? symbol : null;
}

/**
 * Own-property lookup by a route id. A plain `record[id]` also finds inherited members, so ids
 * such as "constructor", "toString" or "__proto__" return a function or object instead of
 * undefined.
 */
export function ownEntry<T>(record: Readonly<Record<string, T>>, key: string | string[] | undefined): T | undefined {
  if (typeof key !== 'string') return undefined;
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}
