import { describe, expect, it } from 'vitest';

import { isDirty } from './dirty';

describe('isDirty', () => {
  const start = { name: 'Home', amount: 100000, years: 10, monthly: 500 };

  it('is clean when nothing changed', () => {
    expect(isDirty(start, { ...start })).toBe(false);
  });

  it('is dirty when one field changed', () => {
    expect(isDirty(start, { ...start, amount: 120000 })).toBe(true);
    expect(isDirty(start, { ...start, name: 'Home ' })).toBe(true);
  });

  it('is clean again when an edit is undone', () => {
    const edited = { ...start, years: 11 };
    expect(isDirty(start, edited)).toBe(true);
    expect(isDirty(start, { ...edited, years: 10 })).toBe(false);
  });

  it('compares lists of records (holding editor)', () => {
    const lots = [{ id: 'a', shares: '3', price: '10', date: '', fee: '' }];
    expect(isDirty({ lots, sells: [] }, { lots: lots.map((x) => ({ ...x })), sells: [] })).toBe(false);
    expect(isDirty({ lots, sells: [] }, { lots: [...lots, { id: 'b', shares: '', price: '', date: '', fee: '' }], sells: [] })).toBe(true);
    expect(isDirty({ lots, sells: [] }, { lots: [], sells: [] })).toBe(true);
  });
});
