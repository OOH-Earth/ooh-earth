import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  isSendable,
  mayHaveArrived,
  removeCapture,
  sendNow,
  verifyQueueIdentity,
} from '@/lib/offlineQueue';
import { ANONYMOUS, classifyQueueItem } from '@/lib/queueIdentity';
import { useEffect, useState } from 'react';

/**
 * Reports saved on this device that have not been confirmed as received. Another account's
 * draft is listed without its contents. Discarding removes the local copy only.
 */
export default function SavedDrafts({
  open,
  onOpenChange,
  items,
  onSend,
  syncing,
  returnFocusRef,
}) {
  const [notice, setNotice] = useState('');
  const [copyText, setCopyText] = useState(null);

  // Opening the drafts settles who is signed in, if that is not yet known.
  useEffect(() => {
    if (open) verifyQueueIdentity();
  }, [open]);

  /** @returns {{ kind: string, label: string, readable: boolean, note: string, action?: string, heading?: string }} */
  const describe = (item) => {
    const kind = classifyQueueItem(item);
    const title = item.payload?.title || 'Saved report';
    // A title, and the contents, are shown only to the confirmed author, or when it was
    // written anonymously.
    const readable = kind === 'own' || item.owner === ANONYMOUS;
    const label = readable
      ? title
      : item.owner
        ? 'Saved under an account'
        : 'Saved report (no recorded author)';
    // A draft with no recorded author may be a member's, so it is not shown or copied.
    const draft = { kind, label, readable };
    if (kind === 'foreign') return { ...draft, note: 'Sign in to that account to send it.' };
    if (kind === 'unresolved')
      return { ...draft, note: 'Waiting to check who is signed in before sending.' };
    const unknown = mayHaveArrived(item);
    if (item.failure === 'rejected')
      return {
        ...draft,
        action: 'Try again',
        note: unknown
          ? 'The server refused the last attempt. An earlier one may have arrived.'
          : 'The server refused this report.',
      };
    if (unknown)
      return {
        ...draft,
        action: kind === 'adoptable' ? 'Send now' : 'Send again',
        heading: 'Delivery not confirmed',
        note: 'It may or may not have arrived. It is not sent again unless you choose to, and sending again may create a second report.',
      };
    if (kind === 'adoptable')
      return {
        ...draft,
        action: 'Send now',
        note: 'Saved before this sign-in and not sent. It is sent only if you choose to.',
      };
    return {
      ...draft,
      note: item.in_flight ? 'Sending now.' : 'Not sent yet. It is sent when you are online.',
    };
  };

  const discard = async (item) => {
    const warning = mayHaveArrived(item)
      ? 'Discard this saved copy? An attempt may already have arrived.'
      : 'Discard this saved report? It has not been confirmed as received.';
    if (window.confirm(warning)) await removeCapture(item.id);
  };

  const act = async (item) => {
    if (
      mayHaveArrived(item) &&
      !window.confirm(
        'Delivery of the earlier attempt is not confirmed. If it arrived, there will be two reports. Send again?',
      )
    )
      return;
    setNotice('Sending…');
    const outcome = await sendNow(item).catch((error) => {
      console.warn('Send failed before completing:', error?.name);
      return 'error';
    });
    setNotice(
      {
        sent: 'Sent.',
        offline: 'You are offline. Nothing was sent.',
        held: 'Not sent: this draft or the signed-in account changed. Check it and try again.',
        rejected: 'The server refused this report.',
        unconfirmed: 'Delivery not confirmed. The draft is still saved.',
        error: 'This device could not complete that. The draft is still saved.',
      }[outcome],
    );
  };

  // A copy the person can keep or pass on, without sending anything.
  const copy = async (item) => {
    const text = JSON.stringify(
      { saved: new Date(item.created).toISOString(), type: item.entityType, ...item.payload },
      null,
      2,
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopyText(null);
      setNotice('Details copied.');
    } catch {
      setCopyText({ id: item.id, text });
      setNotice('Select the text below to copy it.');
    }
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
        <p role="status" className="text-sm text-silver empty:hidden">
          {notice}
        </p>
        {items.some(isSendable) && (
          <button
            type="button"
            onClick={onSend}
            disabled={syncing}
            className="min-h-11 border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone disabled:opacity-50"
          >
            {syncing ? 'Sending…' : 'Send waiting reports'}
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
                {draft.heading && (
                  <p className="mt-1 text-xs font-bold text-flare">{draft.heading}</p>
                )}
                <p className="mt-1 text-xs text-darkgray">
                  {new Date(item.created).toLocaleString()}
                  {draft.note ? ` · ${draft.note}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {draft.action && (
                    <button
                      type="button"
                      onClick={() => act(item)}
                      className="min-h-11 border border-ozone px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-ozone"
                    >
                      {draft.action}
                    </button>
                  )}
                  {draft.readable && (
                    <button
                      type="button"
                      onClick={() => copy(item)}
                      className="min-h-11 border border-slate2 px-3 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-darkgray hover:border-ozone hover:text-ozone"
                    >
                      Copy details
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
                {draft.readable && copyText?.id === item.id && (
                  <textarea
                    readOnly
                    aria-label="Report details"
                    value={copyText.text}
                    onFocus={(event) => event.target.select()}
                    className="mt-2 h-32 w-full border border-slate2 bg-void p-2 font-mono text-[11px] text-silver"
                  />
                )}
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
