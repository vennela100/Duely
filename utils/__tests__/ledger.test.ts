import { buildLedger, byRecentlyUpdated } from '../ledger';
import type { CollectionEntry, Customer } from '@/types';

const customer = (over: Partial<Customer> = {}): Customer => ({
  id: 'c1', name: 'Ravi', phone: '+919876543210', phoneRaw: '9876543210',
  dealAmount: 12000, givenAmount: 10000, dailyAmount: 120, collectionDays: 100,
  startDate: '2026-12-01', endDate: '2027-03-11', status: 'active',
  totalCollected: 0, daysCollected: 0,
  createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-01T09:00:00.000Z',
  ...over,
});

const entry = (
  id: string,
  date: string,
  time: string,
  amount: number,
  kind?: 'received' | 'given',
): CollectionEntry => ({
  id, customerId: 'c1', customerName: 'Ravi', amount, date,
  collectedAt: `${date}T${time}:00.000Z`, method: 'cash', smsSent: false, dayNumber: 1,
  ...(kind ? { kind } : {}),
});

describe('buildLedger — newest first', () => {
  const entries = [
    entry('d1', '2026-12-28', '10:00', 120), // day before yesterday
    entry('y1', '2026-12-29', '10:00', 120), // yesterday
    entry('t1', '2026-12-30', '09:00', 200), // today, earlier
    entry('t2', '2026-12-30', '18:00', 1000, 'given'), // today, later
  ];

  it('orders today → yesterday → day before, opening last', () => {
    const ids = buildLedger(entries, customer({ dealAmount: 13000 })).map((b) => b.id);
    expect(ids).toEqual(['t2', 't1', 'y1', 'd1', 'opening']);
  });

  it('does not depend on input order', () => {
    const shuffled = [entries[2], entries[0], entries[3], entries[1]];
    const ids = buildLedger(shuffled, customer({ dealAmount: 13000 })).map((b) => b.id);
    expect(ids).toEqual(['t2', 't1', 'y1', 'd1', 'opening']);
  });

  it('keeps running balances chronological despite reversed display', () => {
    // Deal 13000 = opening 12000 + later given 1000.
    const byId = Object.fromEntries(
      buildLedger(entries, customer({ dealAmount: 13000 })).map((b) => [b.id, b]),
    );
    expect(byId.opening.amount).toBe(12000);
    expect(byId.d1.balanceAfter).toBe(11880);
    expect(byId.y1.balanceAfter).toBe(11760);
    expect(byId.t1.balanceAfter).toBe(11560);
    expect(byId.t2.balanceAfter).toBe(12560);
    expect(byId.t2.kind).toBe('given');
  });

  it('places a back-dated entry under its own date, not by entry time', () => {
    const list = [
      entry('today', '2026-12-30', '08:00', 100),
      // Entered later today, but for yesterday's date.
      { ...entry('backdated', '2026-12-29', '00:00', 100), collectedAt: '2026-12-30T20:00:00.000Z' },
    ];
    expect(buildLedger(list, customer()).map((b) => b.id)).toEqual(['today', 'backdated', 'opening']);
  });

  it('treats legacy entries without kind as received', () => {
    const [b] = buildLedger([entry('old', '2026-12-30', '10:00', 500)], customer());
    expect(b.kind).toBe('received');
    expect(b.balanceAfter).toBe(11500);
  });

  it('shows just the opening deal when there are no entries', () => {
    expect(buildLedger([], customer())).toEqual([
      expect.objectContaining({ id: 'opening', amount: 12000, opening: true }),
    ]);
  });
});

describe('byRecentlyUpdated', () => {
  it('puts the last updated customer on top', () => {
    const p1 = customer({ id: 'p1', updatedAt: '2026-12-30T10:00:00.000Z' });
    const p2 = customer({ id: 'p2', updatedAt: '2026-12-30T11:00:00.000Z' });
    expect([p1, p2].sort(byRecentlyUpdated).map((c) => c.id)).toEqual(['p2', 'p1']);
    // Updating p1 again moves it back to the top.
    const p1Again = { ...p1, updatedAt: '2026-12-30T12:00:00.000Z' };
    expect([p2, p1Again].sort(byRecentlyUpdated).map((c) => c.id)).toEqual(['p1', 'p2']);
  });

  it('falls back to createdAt when updatedAt is missing', () => {
    const a = customer({ id: 'a', updatedAt: '', createdAt: '2026-12-01T00:00:00.000Z' });
    const b = customer({ id: 'b', updatedAt: '', createdAt: '2026-12-05T00:00:00.000Z' });
    expect([a, b].sort(byRecentlyUpdated).map((c) => c.id)).toEqual(['b', 'a']);
  });
});
