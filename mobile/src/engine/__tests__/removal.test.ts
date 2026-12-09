import { describe, expect, it } from 'vitest';

import { accountRemoval, goalRemoval, holdingRemoval } from '@/engine/removal';
import { EXTRA } from '@/i18n/extra';

const en = EXTRA.en.removeConfirm;
const he = EXTRA.he.removeConfirm;

describe('confirm text for removing a holding', () => {
  it('names every kind of record that will be lost and warns about Tax', () => {
    const c = holdingRemoval(en, 'AAPL', { lots: 2, sales: 1, dividends: 3 });
    expect(c.title).toBe('Remove AAPL from your portfolio?');
    expect(c.body).toBe(
      'This deletes all your AAPL records: 2 purchases, 1 sale, 3 dividends. Your Tax page uses these sales and dividends, so its figures will change. You can’t undo this.',
    );
  });
  it('skips zero counts and the Tax note when there are no sales or dividends', () => {
    const c = holdingRemoval(en, 'VOO', { lots: 1, sales: 0, dividends: 0 });
    expect(c.body).toBe('This deletes all your VOO records: 1 purchase. You can’t undo this.');
  });
  it('uses Hebrew singular and plural forms', () => {
    const c = holdingRemoval(he, 'TEVA', { lots: 1, sales: 2, dividends: 1 });
    expect(c.title).toBe('להסיר את TEVA מהתיק?');
    expect(c.body).toContain('קנייה אחת, 2 מכירות, דיבידנד אחד');
    expect(c.body).toContain(he.holdingTax);
    expect(c.body.endsWith(he.noUndo)).toBe(true);
  });
  it('falls back to a short message when nothing is recorded', () => {
    expect(holdingRemoval(en, 'X', { lots: 0, sales: 0, dividends: 0 }).body).toBe('This removes X from your portfolio. You can’t undo this.');
  });
});

describe('confirm text for the goal and savings accounts', () => {
  it('names the goal and its amount, or just the amount', () => {
    expect(goalRemoval(en, ' New car ', '$20,000').body).toBe('This clears your goal “New car” of $20,000 from your plan. You can’t undo this.');
    expect(goalRemoval(en, '', '$20,000').body).toBe('This clears your goal of $20,000 from your plan. You can’t undo this.');
    expect(goalRemoval(he, 'רכב חדש', '₪80,000').body).toContain('״רכב חדש״');
  });
  it('names the account type, provider and balance', () => {
    const c = accountRemoval(en, 'Pension fund', 'Migdal', '₪250,000');
    expect(c.title).toBe('Delete this account?');
    expect(c.body).toContain('“Pension fund · Migdal” with a balance of ₪250,000');
    expect(accountRemoval(he, 'קרן השתלמות', '', '₪40,000').body).toContain('״קרן השתלמות״');
  });
});

describe('EN and HE parity', () => {
  it('has the same keys and placeholders in both languages', () => {
    expect(Object.keys(he).sort()).toEqual(Object.keys(en).sort());
    const holes = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort();
    for (const k of Object.keys(en) as (keyof typeof en)[]) expect(holes(he[k])).toEqual(holes(en[k]));
  });
});

describe('edge cases (QA, P-241)', () => {
  it('adds the Tax note when there are only dividends', () => {
    expect(holdingRemoval(en, 'SCHD', { lots: 1, sales: 0, dividends: 2 }).body).toBe(
      'This deletes all your SCHD records: 1 purchase, 2 dividends. Your Tax page uses these sales and dividends, so its figures will change. You can’t undo this.',
    );
  });
  it('lists sales of a fully sold position with no purchases left', () => {
    const c = holdingRemoval(en, 'TSLA', { lots: 0, sales: 3, dividends: 0 });
    expect(c.body).toBe('This deletes all your TSLA records: 3 sales. Your Tax page uses these sales and dividends, so its figures will change. You can’t undo this.');
  });
  it('treats a whitespace-only goal name as no name', () => {
    expect(goalRemoval(en, '   ', '$5,000').body).toBe('This clears your goal of $5,000 from your plan. You can’t undo this.');
  });
  it('uses Hebrew plural forms for every record kind', () => {
    expect(holdingRemoval(he, 'TEVA', { lots: 4, sales: 1, dividends: 5 }).body).toContain('4 קניות, מכירה אחת, 5 דיבידנדים');
  });
});
