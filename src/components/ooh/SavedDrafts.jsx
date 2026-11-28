import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  adoptCapture,
  isInterrupted,
  removeCapture,
  sendAgain,
  verifyQueueIdentity,
} from '@/lib/offlineQueue';
import { ANONYMOUS, classifyQueueItem, getQueueIdentity } from '@/lib/queueIdentity';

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
  // Whether an earlier attempt may have reached the server.
  const mayHaveArrived = (item) => Boolean(item.delivery_unknown || isInterrupted(item));

  const describe = (item) => {
    const kind = classifyQueueItem(item);
    const title = item.payload?.title || 'Saved report';
    // A title is shown only to its confirmed author, or when it was written anonymously.
    const label =
      kind === 'own' || item.owner === ANONYMOUS
        ? title
        : item.owner
          ? 'Saved under an account'
          : 'Saved report (no recorded author)';
    if (kind === 'foreign') return { kind, label, note: 'Sign in to that account to send it.' };
    if (kind === 'unresolved')
      return { kind, label, note: 'Waiting to check who is signed in before sending.' };
    if (kind === 'adoptable')
      return {
        kind,
        label,
        action: 'Send now',
        note: mayHaveArrived(item)
          ? 'Saved earlier and may already have arrived. It is sent only if you choose to.'
          : 'Saved before this sign-in. It is sent only if you choose to.',
      };
    if (isInterrupted(item))
      return {
        kind,
        label,
        action: 'Send again',
        note: 'Sending was interrupted, so it may have arrived. Check before sending again.',
      };
    if (item.failure === 'rejected')
      return {
        kind,
        label,
        action: 'Try again',
        note: mayHaveArrived(item)
          ? 'The server refused the last attempt. An earlier one may have arrived.'
          : 'The server refused this report.',
      };
    let note = 'Waiting to send.';
    if (item.status === 'failed')
      note =
        'Delivery not confirmed and automatic retries have stopped. Sending again could create a second copy.';
    else if (item.in_flight) note = 'Sending now.';
    else if (mayHaveArrived(item)) note = 'Delivery not confirmed. It will be sent again.';
    return { kind, label, note };
  };

  const discard = async (item) => {
    const warning = mayHaveArrived(item)
      ? 'Discard this saved copy? An attempt may already have arrived.'
      : 'Discard this saved report? It has not been confirmed as received.';
    if (window.confirm(warning)) await removeCapture(item.id);
  };

  const act = async (item, draft) => {
    if (
      mayHaveArrived(item) &&
      !window.confirm('Send this report? If an earlier attempt arrived, there will be two.')
    )
      return;
    let applied;
    if (draft.kind === 'adoptable') {
      await verifyQueueIdentity();
      const now = getQueueIdentity();
      applied = now.confirmed && (await adoptCapture(item, now.id));
    } else applied = await sendAgain(item);
    if (applied) onSend();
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
                  {draft.action && (
                    <button
                      type="button"
                      onClick={() => act(item, draft)}
                      className="min-h-11 border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone"
                    >
                      {draft.action}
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
