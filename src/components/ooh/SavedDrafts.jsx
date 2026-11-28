import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { adoptCapture, removeCapture, resendAsNew, tryAgain } from '@/lib/offlineQueue';
import { classifyQueueItem, getQueueIdentity } from '@/lib/queueIdentity';

/**
 * Reports saved on this device that have not been confirmed as received. Another account's
 * draft is listed without its contents. Discarding removes the local copy only.
 */
export default function SavedDrafts({
  open,
  onOpenChange,
  items,
  onSend,
  onRetry,
  syncing,
  returnFocusRef,
}) {
  const describe = (item) => {
    const kind = item.version ? classifyQueueItem(item) : 'own';
    if (kind === 'foreign') return { kind, label: 'Saved by another account', note: '' };
    if (kind === 'adoptable')
      return {
        kind,
        label: item.payload?.title || 'Saved report',
        note: item.attempted_at
          ? item.owner
            ? 'A send was already attempted. Sign in as before to confirm it.'
            : 'A send was attempted, so it may have arrived. Check before sending it again.'
          : 'Saved before this sign-in. It is sent only if you choose to.',
      };
    return {
      kind,
      label: item.payload?.title || 'Saved report',
      note:
        item.failure === 'unconfirmed'
          ? 'We could not confirm this arrived. Check your reports before sending it again.'
          : item.failure === 'rejected'
            ? 'The server refused this report. Nothing was saved there.'
            : item.status === 'failed'
              ? 'Needs attention: automatic retries have stopped.'
              : item.attempted_at
                ? 'Delivery not confirmed yet.'
                : 'Waiting to send.',
    };
  };

  const discard = async (item) => {
    const warning =
      item.attempted_at && item.failure !== 'rejected'
        ? 'Discard this saved copy? A send was attempted, so the report may already have arrived.'
        : 'Discard this saved report? It has not been sent.';
    if (window.confirm(warning)) await removeCapture(item.id);
  };

  const sendAgain = async (item) => {
    if (!window.confirm('Send again as a new report? If the first one arrived, there will be two.'))
      return;
    // An attempted draft with no usable author is taken over only as a new submission.
    await resendAsNew(item.id, getQueueIdentity().id);
    onSend();
  };

  const again = async (item) => {
    await tryAgain(item.id);
    onSend();
  };

  const send = async (item) => {
    await adoptCapture(item.id, getQueueIdentity().id);
    onSend();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
        className="z-[2100] max-h-[calc(100dvh_-_1rem)] max-w-md overflow-y-auto border-slate2 bg-void p-4 [&>button]:right-1 [&>button]:top-1 [&>button]:flex [&>button]:h-11 [&>button]:w-11 [&>button]:items-center [&>button]:justify-center"
      >
        <DialogTitle className="pr-11 font-display text-lg text-silver">Saved drafts</DialogTitle>
        <DialogDescription className="text-sm text-darkgray">
          Kept on this device until the server confirms them or you discard them.
        </DialogDescription>
        {items.length === 0 && <p className="text-sm text-darkgray">No saved drafts.</p>}
        {items.length > 0 && (
          <button
            type="button"
            onClick={onRetry}
            disabled={syncing}
            className="min-h-11 border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone disabled:opacity-50"
          >
            {syncing ? 'Sending…' : 'Retry now'}
          </button>
        )}
        <ul className="grid gap-2">
          {items.map((item) => {
            const draft = describe(item);
            return (
              <li key={item.id} className="border border-slate2/60 bg-card p-3">
                <p className="break-words font-mono text-[11px] font-bold text-silver">
                  {draft.label}
                </p>
                <p className="mt-1 text-xs text-darkgray">
                  {new Date(item.created).toLocaleString()}
                  {draft.note ? ` · ${draft.note}` : ''}
                </p>
                <div className="mt-2 flex gap-2">
                  {draft.kind === 'adoptable' && !item.attempted_at && (
                    <button
                      type="button"
                      onClick={() => send(item)}
                      className="min-h-11 border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone"
                    >
                      Send now
                    </button>
                  )}
                  {((draft.kind === 'own' && item.failure === 'unconfirmed') ||
                    (draft.kind === 'adoptable' && item.attempted_at && !item.owner)) && (
                    <button
                      type="button"
                      onClick={() => sendAgain(item)}
                      className="min-h-11 border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone"
                    >
                      Send as new
                    </button>
                  )}
                  {draft.kind === 'own' && item.failure === 'rejected' && (
                    <button
                      type="button"
                      onClick={() => again(item)}
                      className="min-h-11 border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone"
                    >
                      Try again
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => discard(item)}
                    className="min-h-11 border border-slate2 px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-darkgray hover:border-flare hover:text-flare"
                  >
                    Discard
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
