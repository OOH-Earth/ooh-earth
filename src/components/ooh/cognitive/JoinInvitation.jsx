import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X, ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';

// Optional, non-modal "join the field crew" invitation.
//
// Trigger (the only one): a signed-out visitor has stayed ~25s on a reading page
// (/about or /what-is-ooh-earth) with the tab visible. These are explanation
// pages; none of the capture, upload, scan, report, map, AR or auth routes are
// eligible, so it can never interrupt a submission or a draft, and the existing
// ContextualNudge (which only hints on /, /map, /inhome, /ar) never competes.
// As a second guard it also stays hidden while any dialog/menu is open or another
// nudge is publishing its clearance, and in short landscape (no room to spare).
//
// Dismissal: Close or "Explore first" hides it and stores a timestamp in
// localStorage for DISMISS_DAYS. If storage is unavailable the dismissal is kept
// in memory for the rest of the page session, so it can never repeat in a loop.
// No analytics or network calls. Accounts use the existing /register page.

const ELIGIBLE = new Set(['/about', '/what-is-ooh-earth']);
const KEY = 'ooh_join_invite_v1';
const DISMISS_DAYS = 30;
const DELAY_MS = 25000;
const RETRY_MS = 10000;
const MAX_TRIES = 4;

let dismissedInMemory = false;

function isDismissed() {
  if (dismissedInMemory) return true;
  try {
    const at = Number(localStorage.getItem(KEY));
    return !!at && Date.now() - at < DISMISS_DAYS * 86400000;
  } catch {
    return false;
  }
}
function rememberDismissal() {
  dismissedInMemory = true;
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage unavailable: the in-memory flag still applies */
  }
}

function blockedByUi() {
  if (document.hidden) return true;
  if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return true;
  if (document.querySelector('[aria-haspopup][aria-expanded="true"]')) return true;
  if (document.documentElement.style.getPropertyValue('--ooh-nudge-clearance')) return true;
  const short =
    typeof window.matchMedia === 'function' && window.matchMedia('(max-height: 499px)').matches;
  return short;
}

export default function JoinInvitation() {
  const { pathname, search } = useLocation();
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const [show, setShow] = useState(false);
  const boxRef = useRef(null);

  const eligible = ELIGIBLE.has(pathname) && !isAuthenticated && !isLoadingAuth;

  useEffect(() => {
    setShow(false);
    if (!eligible || isDismissed()) return undefined;
    let tries = 0;
    let timer;
    const attempt = () => {
      if (isDismissed()) return;
      if (!blockedByUi()) {
        setShow(true);
        return;
      }
      if (++tries < MAX_TRIES) timer = setTimeout(attempt, RETRY_MS);
    };
    timer = setTimeout(attempt, DELAY_MS);
    return () => clearTimeout(timer);
  }, [eligible, pathname]);

  // Stack LiveActivityFeed above the card while it is visible.
  useEffect(() => {
    const root = document.documentElement;
    const box = boxRef.current;
    if (!show || !box) return undefined;
    root.style.setProperty('--ooh-nudge-clearance', `${Math.ceil(box.offsetHeight) + 14}px`);
    return () => root.style.removeProperty('--ooh-nudge-clearance');
  }, [show]);

  if (!show) return null;

  const close = () => {
    rememberDismissal();
    setShow(false);
  };
  // Same-origin internal path only; /register validates it again with safeReturnTo().
  const returnTo = encodeURIComponent(`${pathname}${search}`);

  return (
    <section
      ref={boxRef}
      aria-labelledby="join-invite-title"
      data-testid="join-invitation"
      className="join-invite fixed left-1/2 z-[70] w-[min(92vw,380px)] -translate-x-1/2 border border-ozone/40 bg-[#0d0d0d] shadow-[0_8px_32px_rgba(0,0,0,0.7)] bottom-[calc(88px+env(safe-area-inset-bottom))] lg:bottom-6"
    >
      <style>{`
        @keyframes join-invite-in{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}
        .join-invite{animation:join-invite-in .3s ease-out both}
        @media (prefers-reduced-motion: reduce){.join-invite{animation:none}}
      `}</style>
      <div className="flex items-center justify-between gap-3 border-b border-ozone/15 pl-4 pr-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ozone/80">
          Mission briefing
        </p>
        <button
          type="button"
          onClick={close}
          className="flex min-h-11 items-center gap-1 px-2 font-mono text-[10px] uppercase tracking-[0.15em] text-silver/80 hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" /> Close
        </button>
      </div>
      <div className="px-4 pb-3 pt-2.5">
        <h2
          id="join-invite-title"
          className="font-display text-lg font-bold leading-tight text-white"
        >
          Join the field crew
        </h2>
        <p className="mt-1 text-[13px] leading-snug text-silver/90">
          You can keep browsing without an account. An account ties your reports to you.
        </p>
        {/* Benefits are hidden on short screens so the card stays small there. */}
        <ul className="mt-2 space-y-1 text-[12px] leading-snug text-silver/80 [@media(max-height:700px)]:hidden">
          <li>– See your own pending reports (not listed publicly until moderated).</li>
          <li>– Edit your profile and export your captures.</li>
          <li>– Optional Founding Profile, off by default.</li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to={`/register?returnTo=${returnTo}`}
            className="flex min-h-11 items-center gap-1.5 border border-ozone bg-ozone px-4 font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-void hover:bg-ozone/90"
          >
            Join OOH Earth <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={close}
            className="min-h-11 border border-slate2 px-4 font-mono text-[11px] uppercase tracking-[0.15em] text-silver hover:border-ozone hover:text-ozone"
          >
            Explore first
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-snug text-dim">Sign up with Google or email.</p>
      </div>
    </section>
  );
}
