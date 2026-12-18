import { base44 } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';
import {
  ANONYMOUS,
  canSendNow,
  classifyQueueItem,
  getQueueIdentity,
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

export class DeliveryOfflineError extends Error {
  constructor() {
    super('Offline, so nothing was sent.');
    this.name = 'DeliveryOfflineError';
    this.offline = true;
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

// Whether some attempt was made whose outcome is unknown. The server does not recognise a
// repeated send, so such a draft is never sent again unless the person confirms it.
export const mayHaveArrived = (item, now = Date.now()) =>
  Boolean(
    item.delivery_unknown ||
    isInterrupted(item, now) ||
    (item.attempted_at && !item.in_flight && item.failure !== 'rejected'),
  );

// Saved but never attempted: the only drafts that are sent without asking.
export const isUnsent = (item) =>
  item.status !== 'failed' && !item.in_flight && !item.attempted_at && !item.delivery_unknown;

// Sends one saved item.
//   live       the person's own send from an open form
//   confirmed  the person chose to send this draft, as it looked to them
//   adopt      with confirmed: file it under this account (draft had no signed-in author)
// Everything else may only send a draft that was never attempted. All of it is checked on the
// stored draft, in the transaction that marks it as being sent, so a stale view or a second
// tab cannot send it too.
export async function deliverItem(item, { live = false, confirmed = false, adopt = null } = {}) {
  if (!live && !adopt && !canSendNow(item, item.owner)) throw new IdentityChangedError();
  if (!live && !navigator.onLine) throw new DeliveryOfflineError();
  if (item.id !== undefined) {
    let refusal = null;
    let stored = null;
    try {
      stored = await patchItem(item.id, (current) => {
        const changed =
          current.attempted_at !== item.attempted_at ||
          current.last_attempt_at !== item.last_attempt_at;
        if (!live && current.owner !== item.owner) refusal = new IdentityChangedError();
        else if (!live && current.in_flight && !isInterrupted(current))
          refusal = new DeliveryBusyError();
        else if (!live && (confirmed ? changed : !isUnsent(current)))
          refusal = new DeliveryBusyError();
        if (refusal) return;
        // Remembered before anything is overwritten: an earlier attempt may have arrived,
        // whatever this one ends in.
        if (mayHaveArrived(current)) current.delivery_unknown = true;
        if (adopt) {
          current.owner = adopt;
          current.version = DRAFT_VERSION;
        }
        current.in_flight = true;
        current.sending_since = Date.now();
        current.attempted_at ??= current.sending_since;
        current.last_attempt_at = current.sending_since;
        delete current.status;
        delete current.failure;
      });
    } catch (error) {
      // The person is waiting on an open form: send even if the draft cannot be marked.
      if (!live) throw Object.assign(new Error(error?.message), { notSent: true });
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

// Marked 'failed' as well as unknown, so an earlier version of the app does not resend it
// if this one is rolled back.
export async function markUnconfirmed(id) {
  await patchItem(id, (item) => {
    release(item);
    item.delivery_unknown = true;
    item.status = 'failed';
    delete item.failure;
  });
  notify();
}

// Records why a send did not complete. The draft is always kept. Only a definite refusal is
// known not to have been saved; a timeout, a network error or a server error may have been.
export async function recordDeliveryFailure(id, error) {
  // Nothing was sent and nothing was locked by this attempt: leave the draft as it is, since
  // another tab may be sending it.
  if (error?.busy || error?.identityChanged || error?.offline || error?.notSent) return undefined;
  if (isPermanentRejection(error)) return markFailed(id, 'rejected');
  return markUnconfirmed(id);
}

// Asks who is signed in right now, before saved drafts are sent.
export async function verifyQueueIdentity() {
  // Without a connection there is nothing to ask; what is already known stands.
  if (!navigator.onLine) return;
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
  return isUnsent(item) && item.version === DRAFT_VERSION && classifyQueueItem(item) === 'own';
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

// A draft whose outcome is unknown is stored as 'failed', so the previous app (a tab still
// running it, or a rollback) does not resend it by itself.
async function holdUnconfirmed() {
  const db = await openDB();
  const tx = db.transaction(STORE, 'readwrite');
  const request = tx.objectStore(STORE).openCursor();
  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor) return;
    const item = cursor.value;
    if (!item.in_flight && item.status !== 'failed' && mayHaveArrived(item))
      cursor.update({ ...item, status: 'failed', delivery_unknown: true });
    cursor.continue();
  };
  await finished(tx);
}

export async function listCaptures() {
  await adoptLegacyStore().catch((error) =>
    console.warn('Could not read earlier drafts:', error?.name),
  );
  await holdUnconfirmed().catch((error) =>
    console.warn('Could not update saved drafts:', error?.name),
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

// The person's decision to send one saved draft, confirmed on screen where it may duplicate.
// `seen` is the draft as they saw it. Resolves to what happened.
export async function sendNow(seen) {
  if (!navigator.onLine) return 'offline';
  await verifyQueueIdentity();
  const identity = getQueueIdentity();
  const kind = classifyQueueItem(seen, identity);
  if (kind !== 'own' && kind !== 'adoptable') return 'held';
  try {
    await deliverItem(seen, {
      confirmed: true,
      adopt: kind === 'adoptable' ? identity.id : null,
    });
    await removeCapture(seen.id);
    return 'sent';
  } catch (error) {
    console.warn('Send did not complete for draft', seen.id, error?.message);
    await recordDeliveryFailure(seen.id, error);
    if (error?.offline) return 'offline';
    if (error?.notSent) return 'error';
    if (error?.busy || error?.identityChanged) return 'held';
    return isPermanentRejection(error) ? 'rejected' : 'unconfirmed';
  }
}

export async function markFailed(id, reason) {
  await patchItem(id, (item) => {
    item.status = 'failed';
    item.failure = reason;
    release(item);
  });
  notify();
}

// Submissions that could not be saved on the device are remembered while the app is open: the
// same content keeps its id, and sending after an unconfirmed attempt asks first. The server
// does not use the id to prevent a second record.
const unsaved = new Map();
const fingerprint = (payload, entityType) =>
  JSON.stringify([
    entityType,
    Object.keys(payload)
      .filter((key) => key !== 'client_operation_id' && payload[key] !== undefined)
      .sort()
      .map((key) => [key, payload[key]]),
  ]);

// Saves the draft on the device before the first send, so a closed tab or a crash does not
// lose the report.
async function submitDraft(payload, entityType) {
  const content = fingerprint(payload, entityType);
  const earlier = unsaved.get(content);
  // Also asked when the form was edited: the earlier attempt may still have arrived.
  const askedUnsaved = [...unsaved.values()].some(
    (other) => other.attempted && other.entityType === entityType,
  );
  // The same content again while a saved draft of it is unconfirmed: a fresh submission is a
  // new operation id, so nothing else would notice that it may repeat a report that arrived.
  const askedSaved =
    !askedUnsaved &&
    (await listCaptures().catch(() => [])).some(
      (saved) =>
        mayHaveArrived(saved) &&
        saved.entityType === entityType &&
        saved.payload?.client_operation_id !== payload.client_operation_id &&
        fingerprint(saved.payload || {}, saved.entityType) === content,
    );
  const asked = askedUnsaved || askedSaved;
  if (
    asked &&
    !window.confirm(
      'An earlier report from this form could not be confirmed. If it arrived and this is the same report, there will be two. Send this one?',
    )
  )
    throw new Error('Not sent. Delivery of an earlier report is not confirmed.');
  if (earlier && !payload.client_operation_id) payload.client_operation_id = earlier.id;
  const normalized = withOperationId(payload);
  const online = navigator.onLine;
  let item = null;
  if (online) activeSends.add(normalized.client_operation_id);
  try {
    // A report that may repeat an unconfirmed one is never sent later without asking again.
    await enqueueCapture(normalized, entityType, {
      ...(online ? { in_flight: true, sending_since: Date.now() } : {}),
      ...(asked ? { delivery_unknown: true } : {}),
    });
    item = (await listCaptures()).find(
      (saved) => saved.operation_id === normalized.client_operation_id,
    );
  } catch (error) {
    // Reported to the person only if the send does not succeed either.
    console.warn('Could not save a draft on this device:', error?.name);
  }
  const notSaved = (attempted) => {
    unsaved.set(content, {
      id: normalized.client_operation_id,
      entityType,
      // Never downgraded: a later offline try does not undo an earlier unconfirmed one.
      attempted: attempted || Boolean(unsaved.get(content)?.attempted),
    });
    return new Error(
      attempted
        ? 'Delivery not confirmed, and this device could not save a copy. Keep this open. Sending again may create a second report.'
        : 'Not sent, and this device could not save a copy (storage unavailable or full). Keep this open and try again.',
    );
  };
  if (!online) {
    if (!item) throw notSaved(false);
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
    if (!item) throw notSaved(true);
    // If this write fails the draft stays marked as being sent, which is also never resent
    // without asking.
    await markUnconfirmed(item.id).catch(() => {});
    return { status: 'queued' };
  }
}

export async function submitCapture(payload) {
  return submitDraft(payload, 'Location');
}

export async function submitFieldCheck(payload) {
  return submitDraft(payload, 'FieldCheck');
}
