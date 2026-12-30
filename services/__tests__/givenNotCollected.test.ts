import type { CollectionEntry, Customer } from '@/types';

// End-to-end through the real local DB: record a payment and a "given" for
// the same customer today, then check what the Collection tab's store sees.
const fresh = () => {
  jest.resetModules();
  const db = require('@/services/localdb') as typeof import('@/services/localdb');
  const svc = require('@/services/collections.service') as typeof import('@/services/collections.service');
  const { useCollectionStore } =
    require('@/store/collection.store') as typeof import('@/store/collection.store');
  return { db, svc, useCollectionStore };
};

const flush = () => new Promise((r) => setTimeout(r, 0));

const ravi: Customer = {
  id: 'c1', name: 'Ravi', phone: '+919876543210', phoneRaw: '9876543210',
  dealAmount: 12000, givenAmount: 10000, dailyAmount: 120, collectionDays: 100,
  startDate: '2026-12-01', endDate: '2027-03-11', status: 'active',
  totalCollected: 0, daysCollected: 0,
  createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('given amounts are not counted as collected', () => {
  it('isReceived handles received, given and legacy entries', () => {
    const { svc } = fresh();
    const base = {
      id: 'e', customerId: 'c1', customerName: 'R', amount: 1, date: '', collectedAt: '',
      method: 'cash', smsSent: false, dayNumber: 1,
    } as CollectionEntry;
    expect(svc.isReceived({ ...base, kind: 'received' })).toBe(true);
    expect(svc.isReceived({ ...base, kind: 'given' })).toBe(false);
    expect(svc.isReceived(base)).toBe(true);
  });

  it('Collection tab store ignores a ₹1,000 given entry', async () => {
    const { db, svc, useCollectionStore } = fresh();
    await db.ready();
    await db.insertCustomer(ravi);

    useCollectionStore.getState().subscribeToday('local');
    await svc.recordGiven('local', { customer: ravi, amount: 1000 });
    await flush();

    // Only a given entry today → nothing collected, customer still pending.
    expect(useCollectionStore.getState().todayEntries).toHaveLength(0);
    expect(useCollectionStore.getState().totalCollectedToday()).toBe(0);
    expect(useCollectionStore.getState().wasCollectedToday('c1')).toBe(false);

    await svc.recordCollection('local', { customer: ravi, amount: 200, method: 'cash', smsSent: false });
    await flush();

    expect(useCollectionStore.getState().todayEntries).toHaveLength(1);
    expect(useCollectionStore.getState().totalCollectedToday()).toBe(200);
    expect(useCollectionStore.getState().wasCollectedToday('c1')).toBe(true);

    // The given entry is still saved and raised the balance due.
    expect(db.getCollections().map((e) => e.kind).sort()).toEqual(['given', 'received']);
    const saved = db.getCustomers()[0];
    expect(saved.dealAmount).toBe(13000);
    expect(saved.totalCollected).toBe(200);

    useCollectionStore.getState().unsubscribeToday();
  });

  it('recording a given amount bumps updatedAt (drives the "Recent" sort)', async () => {
    const { db, svc } = fresh();
    await db.ready();
    await db.insertCustomer(ravi);
    await svc.recordGiven('local', { customer: ravi, amount: 500 });
    expect(db.getCustomers()[0].updatedAt > ravi.updatedAt).toBe(true);
  });
});
