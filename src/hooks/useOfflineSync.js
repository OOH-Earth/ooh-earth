import { useState, useEffect, useCallback, useRef } from 'react';
import {
  listCaptures,
  removeCapture,
  recordDeliveryFailure,
  verifyQueueIdentity,
  deliverItem,
  isSendable,
  isUnsent,
  isInterrupted,
  mayHaveArrived,
  isSendingHere,
} from '@/lib/offlineQueue';
import { getQueueIdentity } from '@/lib/queueIdentity';

export function useOfflineSync() {
  const [pending, setPending] = useState([]);
  const [syncing, setSyncing] = useState(false);
  // Guards against two flush() calls running over the same queue at once (the 'online' event
  // and the 30s interval can fire back-to-back).
  const flushingRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      setPending((await listCaptures()).filter((item) => !isSendingHere(item)));
    } catch {
      setPending([]);
    }
  }, []);

  const flush = useCallback(async () => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    // Set synchronously, before the first await -- React reflects this on
    // the very next render, so the badge disables immediately on click
    // rather than after listCaptures() resolves. A caller awaiting the
    // button's disabled/enabled cycle (real users double-tapping, and this
    // fix's own e2e test serializing manual retries) needs that first
    // render to happen before this function's first await point.
    setSyncing(true);
    try {
      // Only drafts that were never attempted are ever sent here. Identity is also checked
      // when it is still unknown, so that held drafts can be acted on.
      const saved = await listCaptures();
      if (saved.some(isUnsent) || (saved.length && !getQueueIdentity().confirmed))
        await verifyQueueIdentity();
      const items = await listCaptures();
      const unsent = items.filter((item) => isSendable(item));
      if (!unsent.length) return;

      let changed = false;
      for (const item of unsent) {
        try {
          await deliverItem(item);
          await removeCapture(item.id);
          changed = true;
        } catch (err) {
          console.warn('Offline sync failed for item', item.id, err?.message);
          try {
            // A genuine IndexedDB write failure here (rare -- quota, a
            // storage-layer error) must not abort the rest of this loop:
            // one item's write failure has nothing to do with whether the
            // NEXT item's own remote submit will succeed.
            await recordDeliveryFailure(item.id, err);
          } catch (dbErr) {
            console.warn('Failed to record retry for item', item.id, dbErr?.message);
          }
          changed = true;
        }
      }
      if (changed) await refresh();
    } finally {
      setSyncing(false);
      flushingRef.current = false;
    }
  }, [refresh]);

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener('ooh-queue-changed', onChange);
    window.addEventListener('ooh-queue-identity-changed', onChange);
    return () => {
      window.removeEventListener('ooh-queue-changed', onChange);
      window.removeEventListener('ooh-queue-identity-changed', onChange);
    };
  }, [refresh]);

  useEffect(() => {
    const onOnline = () => flush();
    window.addEventListener('online', onOnline);
    const timer = setInterval(() => {
      refresh();
      if (navigator.onLine) flush();
    }, 30000);
    return () => {
      window.removeEventListener('online', onOnline);
      clearInterval(timer);
    };
  }, [flush, refresh]);

  const needsAttention = (item) =>
    item.status === 'failed' || isInterrupted(item) || mayHaveArrived(item);
  const pendingOnly = pending.filter((item) => !needsAttention(item));
  const failedOnly = pending.filter(needsAttention);

  return {
    items: pending,
    pending: pendingOnly,
    pendingCount: pendingOnly.length,
    failed: failedOnly,
    failedCount: failedOnly.length,
    syncing,
    flush,
    refresh,
  };
}
