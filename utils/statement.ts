import type { CollectionEntry, Customer } from '@/types';
import type { Lang } from '@/utils/i18n';
import { remainingAmount } from '@/utils/calc';
import { buildLedger } from '@/utils/ledger';

export const STATEMENT_BASE_URL = 'https://duely-d2e9d.web.app/s/';

export const statementUrl = (token: string): string => `${STATEMENT_BASE_URL}${token}`;

// What the customer's statement page shows. Deliberately minimal: no phone,
// address, notes, photo or profit — only their own name and transactions.
export interface StatementPayload {
  v: 1;
  name: string;
  lang: Lang;
  balance: number;
  totalTaken: number; // deal amount (what they owe in total)
  totalPaid: number;
  updatedAt: string;
  // Newest first. k: r = received (they paid), g = given (they took more),
  // o = opening amount. b = balance due after this row.
  rows: { d: string; k: 'r' | 'g' | 'o'; a: number; b: number }[];
}

export const buildStatementPayload = (
  customer: Customer,
  entries: CollectionEntry[],
  lang: Lang,
  now: string = new Date().toISOString(),
): StatementPayload => ({
  v: 1,
  name: customer.name,
  lang,
  balance: remainingAmount(customer),
  totalTaken: customer.dealAmount,
  totalPaid: customer.totalCollected,
  updatedAt: now,
  rows: buildLedger(entries, customer).map((b) => ({
    d: b.date,
    k: b.opening ? 'o' : b.kind === 'given' ? 'g' : 'r',
    a: b.amount,
    b: b.balanceAfter,
  })),
});

// Content fingerprint (ignores updatedAt) — republish only when this changes.
export const statementSignature = (p: StatementPayload): string =>
  JSON.stringify({ ...p, updatedAt: '' });
