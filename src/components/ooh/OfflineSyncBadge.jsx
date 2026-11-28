import { useRef, useState } from 'react';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import SavedDrafts from '@/components/ooh/SavedDrafts';
import { CloudOff, Loader2, AlertTriangle } from 'lucide-react';

export default function OfflineSyncBadge() {
  const { items, pendingCount, failedCount, syncing, flush, retryFailed } = useOfflineSync();
  const [draftsOpen, setDraftsOpen] = useState(false);
  const trigger = useRef(null);
  const openDrafts = (event) => {
    trigger.current = event.currentTarget;
    setDraftsOpen(true);
  };
  // An open drafts dialog stays open when its last draft is sent or discarded.
  if (!pendingCount && !failedCount && !draftsOpen) return null;
  return (
    // The header row has no spare room, so the queue sits over the right end of the ticker:
    // same header height, no control moved or covered.
    <div
      data-queue
      className="absolute bottom-0 right-0 z-10 flex h-11 items-center gap-1.5 bg-background pl-1.5"
    >
      {pendingCount > 0 && (
        <button
          type="button"
          onClick={openDrafts}
          aria-haspopup="dialog"
          aria-label={`${pendingCount} queued: ${pendingCount} report${pendingCount === 1 ? '' : 's'} waiting to sync. Open saved drafts.`}
          className="flex min-h-11 items-center gap-1.5 border border-flare/60 px-2.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-flare transition-colors hover:bg-flare hover:text-void"
        >
          {syncing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CloudOff className="h-3.5 w-3.5" />
          )}
          <span>{pendingCount} queued</span>
        </button>
      )}
      {failedCount > 0 && (
        // Distinct from "queued": these are not being retried and need a decision. The label
        // says the evidence is safe and gives the next action.
        <button
          type="button"
          onClick={openDrafts}
          aria-haspopup="dialog"
          aria-label={`${failedCount} needs attention: ${failedCount} report${failedCount === 1 ? '' : 's'} could not sync automatically. Your evidence is saved. Open saved drafts.`}
          className="flex min-h-11 items-center gap-1.5 border border-red-500/60 px-2.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-red-400 transition-colors hover:bg-red-500 hover:text-void"
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>{failedCount} needs attention</span>
        </button>
      )}
      <SavedDrafts
        open={draftsOpen}
        onOpenChange={setDraftsOpen}
        items={items}
        onSend={flush}
        onRetry={async () => {
          await retryFailed();
          await flush();
        }}
        syncing={syncing}
        returnFocusRef={trigger}
      />
    </div>
  );
}
