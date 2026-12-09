/**
 * Confirm-dialog text for destructive removals (holding records, saving goal, savings account).
 * Pure: takes the `removeConfirm` strings (i18n/extra.ts) and the facts about what will be lost,
 * and returns the dialog title and message. The screens show it with the themed dialog.
 */
import type { ExtraStrings } from '@/i18n/extra';

export type RemoveConfirmStrings = ExtraStrings['removeConfirm'];
export type ConfirmText = { title: string; body: string };

const put = (t: string, vars: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
const count = (n: number, one: string, many: string) => (n === 1 ? one : put(many, { n }));

/** Removing every purchase, sale and dividend of one symbol. Names how many of each go. */
export function holdingRemoval(t: RemoveConfirmStrings, symbol: string, n: { lots: number; sales: number; dividends: number }): ConfirmText {
  const parts = [
    n.lots ? count(n.lots, t.lotOne, t.lotMany) : '',
    n.sales ? count(n.sales, t.saleOne, t.saleMany) : '',
    n.dividends ? count(n.dividends, t.divOne, t.divMany) : '',
  ].filter(Boolean);
  const body = [
    parts.length ? put(t.holdingBody, { symbol, list: parts.join(', ') }) : put(t.holdingBodyNone, { symbol }),
    n.sales || n.dividends ? t.holdingTax : '',
    t.noUndo,
  ].filter(Boolean);
  return { title: put(t.holdingTitle, { symbol }), body: body.join(' ') };
}

/** Clearing the saving goal. `amount` is already formatted in the user's currency. */
export function goalRemoval(t: RemoveConfirmStrings, name: string, amount: string): ConfirmText {
  const first = name.trim() ? put(t.goalBody, { name: name.trim(), amount }) : put(t.goalBodyNoName, { amount });
  return { title: t.goalTitle, body: `${first} ${t.noUndo}` };
}

/** Deleting one pension / savings account. `kind` is the localized account type. */
export function accountRemoval(t: RemoveConfirmStrings, kind: string, provider: string, balance: string): ConfirmText {
  const account = provider.trim() ? `${kind} · ${provider.trim()}` : kind;
  return { title: t.accountTitle, body: `${put(t.accountBody, { account, balance })} ${t.noUndo}` };
}
