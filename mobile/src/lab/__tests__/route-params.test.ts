import { describe, expect, it } from 'vitest';

import { isSymbol, ownEntry, routeSymbol, safeDecode } from '@/engine/route-params';
import { ACADEMY } from '@/i18n/academy';

describe('safeDecode', () => {
  it('decodes valid text and returns null instead of throwing', () => {
    expect(safeDecode('TEVA.TA')).toBe('TEVA.TA');
    expect(safeDecode('%5ETA125.TA')).toBe('^TA125.TA');
    expect(safeDecode('100%25')).toBe('100%');
    expect(safeDecode('%')).toBeNull();
    expect(safeDecode('%E0%A4%A')).toBeNull();
  });
});

describe('isSymbol', () => {
  it('accepts the ticker shapes the app uses', () => {
    for (const s of ['AAPL', 'TEVA.TA', '1159250.TA', '^TA125.TA', 'BTC-USD', 'ILS=X', 'GC=F', 'BRK-B']) expect(isSymbol(s)).toBe(true);
  });
  it('rejects empty, too long, lower-case and odd characters', () => {
    for (const s of ['', 'aapl', '.TA', '-X', 'A B', 'A/B', '100%', '<script>', 'A'.repeat(21), '__PROTO__ ']) expect(isSymbol(s)).toBe(false);
  });
});

describe('routeSymbol', () => {
  it('normalizes good params', () => {
    expect(routeSymbol('teva.ta')).toBe('TEVA.TA');
    expect(routeSymbol('%5ETA125.TA')).toBe('^TA125.TA');
    expect(routeSymbol(['aapl', 'x'])).toBe('AAPL');
  });
  it('returns null for crafted links instead of throwing', () => {
    expect(routeSymbol('%')).toBeNull();
    expect(routeSymbol('100%')).toBeNull();
    expect(routeSymbol('100%25')).toBeNull();
    expect(routeSymbol('%25')).toBeNull();
    expect(routeSymbol('')).toBeNull();
    expect(routeSymbol(undefined)).toBeNull();
    expect(routeSymbol([])).toBeNull();
    expect(routeSymbol('../settings')).toBeNull();
  });
});

describe('lesson lookup by route id', () => {
  const lessons = ACADEMY.en.lessons;
  it('finds real lessons in both languages', () => {
    expect(ownEntry(lessons, 'budget')?.quiz.length).toBeGreaterThan(0);
    expect(ownEntry(ACADEMY.he.lessons, 'budget')?.quiz.length).toBeGreaterThan(0);
  });
  it('ignores inherited members and bad ids', () => {
    for (const id of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', '', 'nope']) expect(ownEntry(lessons, id)).toBeUndefined();
    expect(ownEntry(lessons, undefined)).toBeUndefined();
    expect(ownEntry(lessons, ['budget'])).toBeUndefined();
  });
});
