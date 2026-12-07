import { describe, expect, it } from 'vitest';

import { parseImport } from '@/engine/csv-import';
import { fitsInStorage, IMPORT_LIMITS, textTooLarge, tooManyRows, utf8Bytes } from '@/engine/import-limits';
import { MONEY } from '@/i18n/money';

const HEADER = 'Date,Action,Symbol,Quantity,Price,Fee,Currency';
const table = (n: number) => [HEADER, ...Array.from({ length: n }, (_, i) => `2025-01-15,Buy,AAPL,${i + 1},190.50,1,USD`)].join('\n');

describe('import limits (P-205)', () => {
  it('keeps the limits in one place, in the agreed order of size', () => {
    expect(IMPORT_LIMITS).toEqual({ maxTextBytes: 1_000_000, maxRows: 5_000, maxStoredBytes: 1_500_000 });
  });

  it('counts UTF-8 bytes for Latin, Hebrew, shekel sign and emoji', () => {
    expect(utf8Bytes('AAPL')).toBe(4);
    expect(utf8Bytes('קנייה')).toBe(10);
    expect(utf8Bytes('₪')).toBe(3);
    expect(utf8Bytes('😀')).toBe(4);
  });

  it('refuses text over the byte limit, including Hebrew that is short in characters', () => {
    expect(textTooLarge('a'.repeat(1000), 1000)).toBe(false);
    expect(textTooLarge('a'.repeat(1001), 1000)).toBe(true);
    // 600 Hebrew letters = 1,200 bytes.
    expect(textTooLarge('א'.repeat(600), 1000)).toBe(true);
    expect(textTooLarge('א'.repeat(500), 1000)).toBe(false);
  });

  it('caps rows at the limit, inclusive', () => {
    expect(tooManyRows(IMPORT_LIMITS.maxRows)).toBe(false);
    expect(tooManyRows(IMPORT_LIMITS.maxRows + 1)).toBe(true);
  });

  it('checks the serialized state against the storage cap', () => {
    expect(fitsInStorage(JSON.stringify({ holdings: [] }))).toBe(true);
    expect(fitsInStorage('x'.repeat(IMPORT_LIMITS.maxStoredBytes))).toBe(true);
    expect(fitsInStorage('x'.repeat(IMPORT_LIMITS.maxStoredBytes + 1))).toBe(false);
  });

  it('20,000 imported lots would not fit (the case that breaks Android reads)', () => {
    const lots = Array.from({ length: 20_000 }, (_, i) => ({ id: `1733500000000-${i}`, symbol: 'AAPL', shares: i + 1, buyPrice: 190.5, date: '2025-01-15', fee: 1 }));
    expect(fitsInStorage(JSON.stringify({ holdings: lots }))).toBe(false);
  });
});

describe('parseImport enforces the caps', () => {
  it('reads a normal file with no limit flag', () => {
    const r = parseImport(table(3));
    expect(r.limit).toBeUndefined();
    expect(r.rows).toHaveLength(3);
  });

  it('accepts exactly the row cap', () => {
    const r = parseImport(table(IMPORT_LIMITS.maxRows));
    expect(r.limit).toBeUndefined();
    expect(r.rows).toHaveLength(IMPORT_LIMITS.maxRows);
  });

  it('refuses one row over the cap, keeping nothing but the count', () => {
    const r = parseImport(table(IMPORT_LIMITS.maxRows + 1));
    expect(r.limit).toBe('rows');
    expect(r.rows).toEqual([]);
    expect(r.found).toBe(IMPORT_LIMITS.maxRows + 1);
  });

  it('refuses text over the size cap without parsing it', () => {
    const big = HEADER + '\n' + 'x'.repeat(IMPORT_LIMITS.maxTextBytes);
    const r = parseImport(big);
    expect(r.limit).toBe('text');
    expect(r.rows).toEqual([]);
  });
});

describe('limit messages exist in English and Hebrew', () => {
  it('has every message with its placeholders in both languages', () => {
    for (const lang of ['en', 'he'] as const) {
      const s = MONEY[lang].importer;
      expect(s.tooLarge).toContain('{mb}');
      expect(s.tooManyRows).toContain('{n}');
      expect(s.tooManyRows).toContain('{max}');
      expect(s.storageFull).toContain('{n}');
    }
    expect(MONEY.he.importer.tooLarge).toMatch(/[֐-׿]/);
  });
});
