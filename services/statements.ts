import { collection, deleteDoc, doc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { getCollections, getCustomers, onCollections, onCustomers, patchCustomer, ready } from './localdb';
import { useUIStore } from '@/store/ui.store';
import {
  buildStatementPayload,
  statementSignature,
  statementUrl,
} from '@/utils/statement';
import type { Customer } from '@/types';

// Public, read-only customer statements at /statements/{token}.
// Security model (see firestore.rules): the token is a random 20-char Firestore
// id and acts as the key — anyone holding the link can `get` that one doc, but
// nobody can list/query the collection, and only the owner can write it.

const COLL = 'statements';

const msgLang = () => useUIStore.getState().msgLang;

const lastPublished = new Map<string, string>(); // token → content signature

const publish = async (uid: string, c: Customer, token: string): Promise<void> => {
  const entries = getCollections().filter((e) => e.customerId === c.id);
  const payload = buildStatementPayload(c, entries, msgLang());
  const sig = statementSignature(payload);
  if (lastPublished.get(token) === sig) return;
  await setDoc(doc(db, COLL, token), {
    ownerUid: uid,
    updatedAt: payload.updatedAt,
    payload: JSON.stringify(payload),
  });
  lastPublished.set(token, sig);
};

// Returns the customer's statement link, creating it on first use. The link is
// known instantly (the token is made on the phone); the upload runs in the
// background so an SMS is never held up — offline writes are queued by
// Firestore and startStatementSync re-publishes on the next change.
// Null when cloud sync isn't signed in (nowhere to host the statement).
export const getStatementLink = async (customerId: string): Promise<string | null> => {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  await ready();
  let c = getCustomers().find((x) => x.id === customerId);
  if (!c) throw new Error('Customer no longer exists');

  let token = c.statementToken;
  if (!token) {
    token = doc(collection(db, COLL)).id; // random auto-id, same as Firestore uses
    // patchCustomer (not updateCustomer) so this doesn't bump "Recent" order.
    await patchCustomer(c.id, { statementToken: token });
    c = { ...c, statementToken: token };
  }
  publish(uid, c, token).catch(() => {});
  return statementUrl(token);
};

export const deleteStatement = async (token: string): Promise<void> => {
  lastPublished.delete(token);
  await deleteDoc(doc(db, COLL, token));
};

// Keep every shared statement current as entries are added/edited.
export const startStatementSync = (uid: string): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const run = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      for (const c of getCustomers()) {
        if (c.statementToken) publish(uid, c, c.statementToken).catch(() => {});
      }
    }, 3000);
  };
  const unsubs = [onCustomers(run), onCollections(run)];
  ready().then(run);
  return () => {
    if (timer) clearTimeout(timer);
    unsubs.forEach((u) => u());
  };
};
