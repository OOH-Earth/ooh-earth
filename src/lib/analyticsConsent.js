// Reversible gate for NON-ESSENTIAL, app-controlled usage analytics.
//
// What this controls (app code only):
//   - base44.analytics.track() events sent via src/lib/trackEvent.js, plus the
//     SDK's own automatic init / heartbeat / session-duration events
//     (POST /api/apps/{appId}/analytics/track/batch).
//   - the build-time analyticsTracker script (vite.config.js) that logs page
//     views to /api/app-logs/{appId}/log-user-in-app/{page}.
//
// What this CANNOT control (injected by the Base44 host into the served HTML,
// configured in the Base44 dashboard, not in this repo): the visitor-tracking
// cookies, the consent listener, and the session-recording bootstrap that
// loads rrweb from unpkg and posts to /api/runtime/session-recordings/ingest.
// See docs/privacy/DATA-MAP.md.
//
// Auth, session and security collection is never routed through this module.
//
// Mode comes from VITE_ANALYTICS_MODE at build time:
//   'consent' (DEFAULT) - collect only after an explicit grant stored in this
//             browser. Nothing in the app grants it yet, so by default no
//             app-controlled analytics are sent. A failing/blocked storage
//             read counts as "no grant" (fail closed).
//   'off'     - never collect, even with a stored grant.
//   'on'      - collect unless the browser sends Global Privacy Control / Do
//             Not Track, or a denial is stored. Must be chosen explicitly.
// Rollback to the previous behaviour = rebuild with VITE_ANALYTICS_MODE=on.
// This is not a consent-compliance mechanism and says nothing about the host.

export const CONSENT_KEY = 'ooh_analytics_consent';
export const MODES = ['on', 'consent', 'off'];

export function normalizeMode(value) {
  const v = String(value ?? '')
    .trim()
    .toLowerCase();
  return MODES.includes(v) ? v : 'consent';
}

/**
 * Pure decision function (unit-tested). `stored` is 'granted' | 'denied' | null.
 * @param {{ mode?: unknown, stored?: string | null, gpc?: boolean, dnt?: string | null }} [options]
 */
export function resolveAnalyticsAllowed({ mode, stored, gpc, dnt } = {}) {
  const m = normalizeMode(mode);
  if (m === 'off') return false;
  if (gpc === true || dnt === '1' || dnt === 'yes') return false;
  if (stored === 'denied') return false;
  if (m === 'consent') return stored === 'granted';
  return true;
}

function readStored() {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

function buildMode() {
  try {
    return normalizeMode(/** @type {any} */ (import.meta).env?.VITE_ANALYTICS_MODE);
  } catch {
    return 'consent';
  }
}

export function analyticsAllowed() {
  const nav = typeof navigator === 'undefined' ? {} : navigator;
  return resolveAnalyticsAllowed({
    mode: buildMode(),
    stored: readStored(),
    gpc: nav.globalPrivacyControl === true,
    dnt: nav.doNotTrack,
  });
}

// Records the visitor's choice. Also informs the host's consent listener via
// the same dataLayer convention it reads, so a host configured for consent
// mode stays in step. The SDK client is created once at load, so a change of
// choice takes full effect on the next page load.
export function setAnalyticsConsent(granted) {
  try {
    localStorage.setItem(CONSENT_KEY, granted ? 'granted' : 'denied');
  } catch {
    /* storage unavailable: the choice applies to this load only */
  }
  try {
    const w = /** @type {any} */ (window);
    const layer = (w.dataLayer = w.dataLayer || []);
    layer.push(['consent', 'update', { analytics_storage: granted ? 'granted' : 'denied' }]);
  } catch {
    /* no window */
  }
}
