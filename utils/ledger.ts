import type { CollectionEntry, Customer, EntryKind } from '@/types';

export interface Bubble {
  id: string;
  kind: EntryKind;
  amount: number;
  at: string; // ISO for time + sort
  date: string; // yyyy-mm-dd for grouping
  balanceAfter: number;
  opening?: boolean;
}

// Builds the customer's ledger in display order: newest day first (today,
// yesterday, ...), latest entry first within a day, opening deal at the bottom.
// Running balances are computed chronologically before the order is flipped.
export const buildLedger = (entries: CollectionEntry[], customer: Customer): Bubble[] => {
  const asc = [...entries].sort((a, b) => a.collectedAt.localeCompare(b.collectedAt));
  const givenExtra = asc
    .filter((e) => e.kind === 'given')
    .reduce((s, e) => s + e.amount, 0);
  const openingDeal = Math.max(customer.dealAmount - givenExtra, 0);

  const opening: Bubble = {
    id: 'opening',
    kind: 'given',
    amount: openingDeal,
    at: customer.createdAt || customer.startDate,
    date: customer.startDate,
    balanceAfter: openingDeal,
    opening: true,
  };

  let balance = openingDeal;
  const bubbles: Bubble[] = [];
  for (const e of asc) {
    const kind: EntryKind = e.kind ?? 'received';
    balance += kind === 'given' ? e.amount : -e.amount;
    bubbles.push({
      id: e.id,
      kind,
      amount: e.amount,
      at: e.collectedAt,
      date: e.date,
      balanceAfter: Math.max(balance, 0),
    });
  }

  bubbles.sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
  bubbles.push(opening);
  return bubbles;
};

// Most recently added/updated first (new customer, new entry, edit).
export const byRecentlyUpdated = (a: Customer, b: Customer): number =>
  (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt);
