import { buildStatementPayload, statementSignature, statementUrl } from '../statement';
import type { CollectionEntry, Customer } from '@/types';

const customer: Customer = {
  id: 'c1', name: 'Ravi Kumar', phone: '+919876543210', phoneRaw: '9876543210',
  address: '12 Secret Street', notes: 'private note', photo: 'file://photo.jpg',
  dealAmount: 13000, givenAmount: 11000, dailyAmount: 120, collectionDays: 100,
  startDate: '2026-12-01', endDate: '2027-03-11', status: 'active',
  totalCollected: 200, daysCollected: 1,
  createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-30T10:00:00.000Z',
  statementToken: 'AbCdEfGhIjKlMnOpQrSt',
};

const entries: CollectionEntry[] = [
  { id: 'e1', customerId: 'c1', customerName: 'Ravi Kumar', amount: 200, date: '2026-12-29',
    collectedAt: '2026-12-29T10:00:00.000Z', method: 'cash', smsSent: true, dayNumber: 1, kind: 'received',
    notes: 'should not leak' },
  { id: 'e2', customerId: 'c1', customerName: 'Ravi Kumar', amount: 1000, date: '2026-12-30',
    collectedAt: '2026-12-30T10:00:00.000Z', method: 'cash', smsSent: false, dayNumber: 1, kind: 'given' },
];

describe('buildStatementPayload', () => {
  const p = buildStatementPayload(customer, entries, 'te', '2026-12-30T12:00:00.000Z');

  it('lists transactions newest first with running balance, opening last', () => {
    expect(p.rows).toEqual([
      { d: '2026-12-30', k: 'g', a: 1000, b: 12800 },
      { d: '2026-12-29', k: 'r', a: 200, b: 11800 },
      { d: '2026-12-01', k: 'o', a: 12000, b: 12000 },
    ]);
  });

  it('shows balance and totals', () => {
    expect(p.balance).toBe(12800);
    expect(p.totalTaken).toBe(13000);
    expect(p.totalPaid).toBe(200);
    expect(p.name).toBe('Ravi Kumar');
    expect(p.lang).toBe('te');
  });

  it('never includes private fields', () => {
    const json = JSON.stringify(p);
    for (const secret of ['9876543210', 'Secret Street', 'private note', 'photo.jpg', 'should not leak', 'AbCdEfGh', 'givenAmount', 'c1']) {
      expect(json).not.toContain(secret);
    }
  });
});

describe('statementSignature', () => {
  it('ignores the timestamp so unchanged data is not re-published', () => {
    const a = buildStatementPayload(customer, entries, 'te', '2026-12-30T12:00:00.000Z');
    const b = buildStatementPayload(customer, entries, 'te', '2026-12-31T08:00:00.000Z');
    expect(statementSignature(a)).toBe(statementSignature(b));
  });

  it('changes when a new entry is added', () => {
    const a = buildStatementPayload(customer, entries, 'te');
    const b = buildStatementPayload(customer, [...entries, { ...entries[0], id: 'e3', date: '2026-12-31', collectedAt: '2026-12-31T09:00:00.000Z' }], 'te');
    expect(statementSignature(a)).not.toBe(statementSignature(b));
  });
});

it('builds the https statement link', () => {
  expect(statementUrl('AbCdEfGhIjKlMnOpQrSt')).toBe('https://duely-d2e9d.web.app/s/AbCdEfGhIjKlMnOpQrSt');
});
