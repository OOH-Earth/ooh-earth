import { useRef, useState } from 'react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import SavedDrafts from '@/components/ooh/SavedDrafts';
import { CloudOff, Loader2, AlertTriangle } from 'lucide-react';

export default function OfflineSyncBadge() {
  const { items, pendingCount, failedCount, syncing, flush, retryFailed } = useOfflineSync();
  const [draftsOpen, setDraftsOpen] = useState(false);
  const draftsButton = useRef(null);
  // The phone header has room for one control: there the badge opens the drafts, which
  // include the retry action.
  const compact = useMediaQuery('(max-width: 639px)');
  const openDrafts = (event) => {
    draftsButton.current = event.currentTarget;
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
          onClick={compact ? openDrafts : flush}
          aria-haspopup={compact ? 'dialog' : undefined}
          disabled={syncing}
          aria-label={`${pendingCount} report${pendingCount === 1 ? '' : 's'} waiting to sync`}
          className="flex min-h-11 items-center gap-1.5 border border-flare/60 px-2.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-flare transition-colors hover:bg-flare hover:text-void disabled:opacity-50"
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
        // Distinct from "queued" -- these stopped retrying automatically
        // (see useOfflineSync's flush()) and need an explicit tap. The
        // label says the evidence is safe and gives the next action,
        // rather than exposing the internal retry-exhaustion mechanism.
        <button
          onClick={compact ? openDrafts : retryFailed}
          aria-haspopup={compact ? 'dialog' : undefined}
          disabled={syncing}
          aria-label={`${failedCount} report${failedCount === 1 ? '' : 's'} could not sync automatically. Your evidence is saved. Tap to retry sending.`}
          className="flex min-h-11 items-center gap-1.5 border border-red-500/60 px-2.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-red-400 transition-colors hover:bg-red-500 hover:text-void disabled:opacity-50"
        >
          {syncing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" />
          )}
          <span>{failedCount} needs attention</span>
        </button>
      )}
      {!compact && (
        <button
          type="button"
          onClick={openDrafts}
          aria-haspopup="dialog"
          className="flex min-h-11 items-center border border-slate2 px-2.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-darkgray transition-colors hover:border-ozone hover:text-ozone"
        >
          Drafts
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
        returnFocusRef={draftsButton}
      />
    </div>
  );
}
