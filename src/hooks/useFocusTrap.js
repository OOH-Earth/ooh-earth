import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * WAI-ARIA dialog focus management for hand-rolled overlays (no radix-ui
 * Dialog underneath). Callers keep their own open/close state and Escape
 * handling -- this only owns what happens to focus while open:
 *
 *  - moves focus into the container when it opens
 *  - traps Tab/Shift+Tab within the container's focusable elements
 *  - restores focus to whatever was focused before it opened, on close
 *  - sets role="dialog" / aria-modal="true" (+ optional aria-label) on the
 *    container so screen readers announce it correctly
 *
 * Works with either mount pattern already in use across the app: containers
 * that conditionally render ({open && <div>...</div>}) and containers that
 * stay mounted and toggle visibility via aria-hidden + CSS transition
 * (e.g. CommandCenter) -- the effect only does anything while `open` is
 * true, either way.
 *
 * @param {import('react').RefObject<HTMLElement>} containerRef
 * @param {boolean} open
 * @param {{label?: string, immediateFocus?: boolean, restoreFocus?: boolean}} [options]
 *   restoreFocus (default true): set false on all but one of several traps that open together
 *   (NavMenu), so a later trap that captured a control inside the first trap's panel cannot
 *   overwrite the first trap's restore to the real opener.
 *   immediateFocus: also try to move
 *   focus onto a control synchronously (not only on the next frame). Opt-in: only for overlays
 *   whose controls are focusable the moment they mount, so a slow frame cannot leave a first Tab
 *   running from the opener. Other overlays keep the frame-only behaviour.
 */
export function useFocusTrap(
  containerRef,
  open,
  { label, immediateFocus = false, restoreFocus = true } = {},
) {
  const previouslyFocused = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    if (!open) {
      // Always-mounted overlays (CommandCenter) toggle visibility via
      // aria-hidden + a CSS transition instead of unmounting -- aria-hidden
      // alone does not remove focusability, so descendants stay tabbable
      // unless something native blocks it too. `inert` is the correct
      // pairing (WHATWG-recommended), but React (pre-19; this app is on
      // 18) does not recognize it as a JSX prop -- confirmed live: passing
      // inert={!open} on the element renders no attribute at all. Set it
      // imperatively on the DOM node instead. Conditionally-rendered
      // overlays (UnitFinder/QuickCapture/NavMenu) never reach this branch
      // with a real container -- they return null / unmount when closed,
      // so containerRef.current is already null and the guard above exits
      // first; this is a no-op for them either way.
      container.inert = true;
      return undefined;
    }
    container.inert = false;

    previouslyFocused.current = document.activeElement;
    container.setAttribute('role', 'dialog');
    container.setAttribute('aria-modal', 'true');
    if (label) container.setAttribute('aria-label', label);

    // Not el.offsetParent !== null -- offsetParent is always null for
    // position:fixed elements regardless of visibility, and every overlay
    // in this app is position:fixed. A non-zero layout box is the check
    // that actually works across positioning schemes.
    const isVisible = (/** @type {HTMLElement} */ el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const getFocusable = () =>
      /** @type {HTMLElement[]} */ (
        Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR))
      ).filter(isVisible);

    // `immediate`: the synchronous attempt only moves focus onto a real control. It never parks
    // focus on the container (that fallback is left to the frame retry), so an overlay whose
    // controls are not focusable yet is not announced as a bare container first.
    const focusFirst = (immediate = false) => {
      // A user may already have focused an input before this deferred frame runs.
      // Preserve that choice rather than stealing focus during typing.
      if (container.contains(document.activeElement)) return;
      const focusables = getFocusable();
      if (focusables.length) {
        focusables[0].focus();
      } else if (!immediate) {
        if (!container.hasAttribute('tabindex')) container.setAttribute('tabindex', '-1');
        container.focus();
      }
    };
    // Deferred one frame -- transition-based overlays (CommandCenter) are
    // already mounted when `open` flips true, so the frame lets any
    // display/visibility change from the transition settle first.
    // With immediateFocus, try now as well: if the next frame is slow (busy page, throttled tab),
    // a user's first Tab would otherwise run from the opener, outside the dialog. The frame retry
    // below still covers overlays whose controls are not focusable until a transition settles.
    if (immediateFocus) focusFirst(true);
    const raf = requestAnimationFrame(() => focusFirst());

    const onKeyDown = (e) => {
      if (e.key !== 'Tab') return;
      const focusables = getFocusable();
      if (!focusables.length) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    container.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      container.removeEventListener('keydown', onKeyDown);
      const toRestore = previouslyFocused.current;
      if (restoreFocus && toRestore && typeof toRestore.focus === 'function') toRestore.focus();
    };
  }, [open, containerRef, label, immediateFocus, restoreFocus]);
}
