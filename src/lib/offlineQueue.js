import { base44 } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';
import {
  ANONYMOUS,
  canSendNow,
  classifyQueueItem,
  IdentityChangedError,
  ownerForNewItem,
  setQueueIdentity,
  setQueueIdentityUnresolved,
} from '@/lib/queueIdentity';

// A database of its own: the previous app does not read it, so if the app is rolled back it
// cannot send drafts that are being held. They reappear when this version returns.
const DB_NAME = 'ooh_drafts';
const LEGACY_DB = 'ooh_offline';
const STORE = 'captures';
// Storage that does not answer must not stop a report from being sent.
const STORAGE_TIMEOUT_MS = 4000;
const MAX_RETRIES = 5;
// A send still marked as running after this long was cut off (page closed, crash).
const IN_FLIGHT_MS = 90 * 1000;
// Items written by this version record their author. Older items do not, and are sent only
// when the person says so.
const DRAFT_VERSION = 2;

function openDB(name = DB_NAME) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Device storage did not respond.')),
      STORAGE_TIMEOUT_MS,
    );
    const req = indexedDB.open(name, 3);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      }
      const store = req.transaction.objectStore(STORE);
      if (!store.indexNames.contains('operation_id'))
        store.createIndex('operation_id', 'operation_id', { unique: true });
    };
    req.onsuccess = () => {
      clearTimeout(timer);
      resolve(req.result);
    };
    req.onerror = () => {
      clearTimeout(timer);
      reject(req.error);
    };
  });
}

const finished = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
const result = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

// Moves drafts written by the previous app (or a tab still running it) into this version's
// database. A moved draft has no recorded author, so it is held until the person sends it.
async function adoptLegacyStore() {
  const old = await openDB(LEGACY_DB);
  const rows = await result(old.transaction(STORE, 'readonly').objectStore(STORE).getAll());
  if (!rows.length) return;
  const db = await openDB();
  let failure = null;
  for (const row of rows) {
    try {
      await moveRow(old, db, row);
    } catch (error) {
      failure ??= error; // the row stays where it is; the others are still moved
    }
  }
  if (failure) throw failure;
}

async function moveRow(old, db, row) {
  // The oldest drafts carry no operation id, which the server requires. It is written to the
  // old row first, so an interrupted move cannot give one draft two ids.
  const operation = row.operation_id || operationId(row.payload);
  const prepared = {
    ...row,
    operation_id: operation,
    payload: { ...row.payload, client_operation_id: row.payload?.client_operation_id || operation },
  };
  if (!row.operation_id || !row.payload?.client_operation_id) {
    const keep = old.transaction(STORE, 'readwrite');
    keep.objectStore(STORE).put(prepared);
    await finished(keep);
  }
  const { id, version: _version, ...copy } = prepared;
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).add({ ...copy, delivery_unknown: true }).onerror = (event) => {
    // Only "already moved" is harmless. Anything else must abort, or the delete below would
    // remove the only copy.
    if (event.target.error?.name !== 'ConstraintError') return;
    event.preventDefault();
    event.stopPropagation();
  };
  await finished(tx);
  const done = old.transaction(STORE, 'readwrite');
  done.objectStore(STORE).delete(id);
  await finished(done);
}

function notify() {
  window.dispatchEvent(new CustomEvent('ooh-queue-changed'));
}

// Sends this tab is running right now: not offered as "saved drafts" while they are.
const activeSends = new Set();
export const isSendingHere = (item) => activeSends.has(item.operation_id);

function randomId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function operationId(payload) {
  return payload?.client_operation_id || randomId();
}

function withOperationId(payload) {
  const target = payload || {};
  if (!target.client_operation_id) target.client_operation_id = operationId(target);
  return target;
}

export class DeliveryBusyError extends Error {
  constructor() {
    super('This draft is already being sent.');
    this.name = 'DeliveryBusyError';
    this.busy = true;
  }
}

const statusOf = (error) => error?.status ?? error?.response?.status;

// A refusal that sending the same thing again cannot change, so nothing was saved. Every other
// failure leaves delivery unknown.
export function isPermanentRejection(error) {
  return [400, 403, 413, 422].includes(statusOf(error));
}

async function submitRemote(payload, entityType) {
  const response = await base44.functions.invoke('submitOffline', {
    entity_type: entityType,
    payload,
  });
  const result = response?.data ?? response;
  if (!result?.ok || !result.record) throw new Error('Submission unavailable');
  return result.record;
}

// Changes one stored item inside a single transaction, which the browser serialises across
// tabs. Returns the item as stored afterwards, or null if it no longer exists.
async function patchItem(id, change) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    let result = null;
    const get = store.get(id);
    get.onsuccess = () => {
      const item = get.result;
      if (!item) return;
      change(item);
      result = item;
      store.put(item);
    };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// Sends one saved item. `live` is the person's own send from an open form; anything sent later
// must still belong to whoever is signed in at that moment. Author and "being sent" are checked
// on the stored draft, in the same transaction that marks it, so a stale tab cannot send a
// draft that has since changed hands, and two tabs do not send it together.
export async function deliverItem(item, { live = false } = {}) {
  if (!live && !canSendNow(item, item.owner)) throw new IdentityChangedError();
  if (item.id !== undefined) {
    let refusal = null;
    let stored = null;
    try {
      stored = await patchItem(item.id, (current) => {
        if (!live && current.owner !== item.owner) refusal = new IdentityChangedError();
        else if (!live && (current.in_flight || current.status !== item.status))
          refusal = new DeliveryBusyError();
        if (refusal) return;
        current.in_flight = true;
        current.sending_since = Date.now();
        current.attempted_at ??= current.sending_since;
      });
    } catch (error) {
      // The person is waiting on an open form: send even if the draft cannot be marked.
      if (!live) throw error;
      return submitRemote(item.payload, item.entityType);
    }
    if (!stored) return null; // discarded or already sent by another tab
    if (refusal) throw refusal;
  }
  return submitRemote(item.payload, item.entityType);
}

const release = (item) => {
  delete item.in_flight;
  delete item.sending_since;
};

// Remembered from then on: some attempt may have arrived.
const unknown = (item) => {
  item.delivery_unknown = true;
};

// Records why a send did not complete. The draft is always kept.
export async function recordDeliveryFailure(id, error) {
  // Nothing was sent and nothing was locked by this attempt: leave the draft as it is, since
  // another tab may be sending it.
  if (error?.busy || error?.identityChanged) return undefined;
  if (isPermanentRejection(error)) return markFailed(id, 'rejected');
  await patchItem(id, unknown);
  return incrementRetries(id); // marks 'failed' at MAX_RETRIES, never deletes
}

// Asks who is signed in right now, before saved drafts are sent.
export async function verifyQueueIdentity() {
  try {
    setQueueIdentity((await base44.auth.me())?.id);
  } catch (error) {
    if ([401, 403].includes(statusOf(error))) setQueueIdentity(null);
    else setQueueIdentityUnresolved();
  }
}

// A send that started and never reported back. It may have arrived, so it is not repeated
// unless the person asks.
export const isInterrupted = (item, now = Date.now()) =>
  Boolean(item.in_flight) && now - (item.sending_since || 0) >= IN_FLIGHT_MS;

// True if the item may be sent automatically right now.
export function isSendable(item) {
  if (item.status === 'failed' || item.in_flight) return false;
  return item.version === DRAFT_VERSION && classifyQueueItem(item) === 'own';
}

export async function enqueueCapture(payload, entityType = 'Location', extra = {}) {
  const normalized = withOperationId(payload);
  const db = await openDB();
  const existing = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).index('operation_id').get(normalized.client_operation_id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  if (existing) return existing;
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const req = tx.objectStore(STORE).add({
        payload: normalized,
        operation_id: normalized.client_operation_id,
        entityType,
        created: Date.now(),
        retries: 0,
        version: DRAFT_VERSION,
        // Without a session token the author is certainly anonymous, whatever was seen before.
        owner: appParams.token ? ownerForNewItem() : ANONYMOUS,
        ...extra,
      });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (error) {
    if (error?.name !== 'ConstraintError') throw error;
    return (await listCaptures()).find(
      (item) => item.operation_id === normalized.client_operation_id,
    );
  }
  notify();
}

export async function listCaptures() {
  await adoptLegacyStore().catch((error) =>
    console.warn('Could not read earlier drafts:', error?.name),
  );
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function removeCapture(id) {
  const db = await openDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const req = tx.objectStore(STORE).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  notify();
}

const reopen = (item) => {
  if (item.in_flight) item.delivery_unknown = true;
  release(item);
  delete item.status;
  delete item.failure;
  item.retries = 0;
};

// Applies the person's choice only if the draft is still the one they were looking at: same
// author, and not being sent right now by another tab. Returns whether it applied.
/** @param {(item: object) => void} [change] */
async function reopenIfUnchanged(seen, change = (_item) => {}) {
  let applied = false;
  await patchItem(seen.id, (item) => {
    if (item.owner !== seen.owner || (item.in_flight && !isInterrupted(item))) return;
    reopen(item);
    change(item);
    applied = true;
  });
  notify();
  return applied;
}

// The person's decision to send a refused or interrupted draft again, with the same identity.
export const sendAgain = (seen) => reopenIfUnchanged(seen);

// Hands a draft with no signed-in author (anonymous, or saved by an older version) to whoever
// is using the app now, at their explicit request.
export async function adoptCapture(seen, owner) {
  if (!owner || (seen.owner && seen.owner !== ANONYMOUS)) return false;
  return reopenIfUnchanged(seen, (item) => {
    item.owner = owner;
    item.version = DRAFT_VERSION;
  });
}

export async function markFailed(id, reason) {
  await patchItem(id, (item) => {
    item.status = 'failed';
    item.failure = reason;
    release(item);
  });
  notify();
}

// Releases an item for a later attempt without counting it as a failed retry.
export async function markWaiting(id) {
  await patchItem(id, release);
  notify();
}

export async function incrementRetries(id) {
  const db = await openDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const rec = getReq.result;
      if (!rec) return resolve();
      rec.retries = (rec.retries || 0) + 1;
      release(rec);
      // Automatic retries are exhausted at MAX_RETRIES, but the captured
      // evidence is not discarded -- mark it 'failed' instead of deleting
      // so it stays visible and locally recoverable via retryCapture()
      // below. Previously this branch called store.delete(id), silently
      // destroying a user's offline field report with no failure
      // indication at all.
      if (rec.retries >= MAX_RETRIES) rec.status = 'failed';
      // Bug fixed alongside the above: this put request's own onsuccess/
      // onerror were never wired up, so this promise never resolved or
      // rejected on the normal (record-found) path -- confirmed live via
      // console instrumentation, not assumed from reading the code. Every
      // failed sync hung flush() forever on its very first failure,
      // permanently disabling the retry button (stuck syncing:true) and
      // blocking the rest of the queue loop from ever reaching later
      // items, since the for-of loop awaits this call sequentially.
      const putReq = store.put(rec);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
  notify();
}

// Explicit user-initiated retry for an item that already exhausted
// automatic retries. Not looped or timer-driven -- the automatic flush
// path (useOfflineSync's flush()) deliberately excludes 'failed' items so
// they don't hammer the backend forever; this is the only path back to
// synced, at the user's own pace.
export async function retryCapture(id) {
  const db = await openDB();
  const rec = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  if (!rec) return { status: 'missing' };
  try {
    // Asked for by the person. The server may or may not recognise an earlier arrival.
    await deliverItem(rec);
    await removeCapture(id);
    return { status: 'synced' };
  } catch (err) {
    console.warn('Manual retry failed for item', id, err?.message);
    await recordDeliveryFailure(id, err);
    // Stays 'failed' -- still visible, still recoverable, no further
    // automatic action taken.
    return { status: 'failed' };
  }
}

// Submissions that could not be saved on the device keep their identity while the app is
// open, so sending the same content again cannot become a second record.
const unsaved = new Map();
const fingerprint = (payload, entityType) =>
  JSON.stringify([
    entityType,
    Object.keys(payload)
      .filter((key) => key !== 'client_operation_id')
      .sort()
      .map((key) => [key, payload[key]]),
  ]);

// Saves the draft on the device before the first send, so a closed tab or a crash does not
// lose the report.
async function submitDraft(payload, entityType) {
  const content = fingerprint(payload, entityType);
  if (!payload.client_operation_id && unsaved.has(content))
    payload.client_operation_id = unsaved.get(content);
  const normalized = withOperationId(payload);
  const online = navigator.onLine;
  let item = null;
  if (online) activeSends.add(normalized.client_operation_id);
  try {
    await enqueueCapture(
      normalized,
      entityType,
      online ? { in_flight: true, sending_since: Date.now() } : {},
    );
    item = (await listCaptures()).find(
      (saved) => saved.operation_id === normalized.client_operation_id,
    );
  } catch (error) {
    // Reported to the person only if the send does not succeed either.
    console.warn('Could not save a draft on this device:', error?.name);
  }
  const notSaved = () => {
    unsaved.set(content, normalized.client_operation_id);
    return new Error(
      'Not sent, and this device could not save a copy (storage unavailable or full). Keep this open and try again.',
    );
  };
  if (!online) {
    if (!item) throw notSaved();
    return { status: 'queued' };
  }
  const attempt = item ?? {
    payload: normalized,
    operation_id: normalized.client_operation_id,
    entityType,
    version: DRAFT_VERSION,
  };
  try {
    const rec = await deliverItem(attempt, { live: true });
    unsaved.delete(content);
    // A send that arrived is complete even if clearing the draft fails.
    activeSends.delete(normalized.client_operation_id);
    if (item) await removeCapture(item.id).catch(() => {});
    return { status: 'synced', rec: { lat: normalized.lat, lng: normalized.lng, ...rec } };
  } catch (err) {
    activeSends.delete(normalized.client_operation_id);
    if (isPermanentRejection(err)) {
      // Reported on the open form, and kept in drafts until the person discards it.
      if (item) await markFailed(item.id, 'rejected').catch(() => {});
      throw new Error('The server refused this submission. Check the details and try again.');
    }
    console.warn('Delivery not confirmed, keeping the draft:', err?.message);
    if (!item) throw notSaved();
    await patchItem(item.id, unknown).catch(() => {});
    await markWaiting(item.id).catch(() => {});
    return { status: 'queued' };
  }
}

export async function submitCapture(payload) {
  return submitDraft(payload, 'Location');
}

export async function submitFieldCheck(payload) {
  return submitDraft(payload, 'FieldCheck');
}

export { MAX_RETRIES };
