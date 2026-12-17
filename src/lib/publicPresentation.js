// Public-presentation switches prepared for funder/backer review (2026-12-17).
// Hiding is presentation only: routes, wallet addresses, contracts, funding records
// and the Treasury Console are untouched. Set a flag back to restore that surface.
// Each change to these values needs the owner's sign-off before release.

/** Token, Zora and crypto-treasury promotion (footer, menus, Home, Campaign, Support). */
export const SHOW_CRYPTO_PROMOTION = false;

/** Pages withdrawn from public view: their direct URLs show a neutral notice. Code is kept. */
const WITHDRAWN =
  /^\/(capital(\/.*)?|investor-access|investor|console|portal\/investor|zora|inhome|trash|card|journey|guides|store(\/(?!admin(\/|$)).*)?)$/i;
/** Pages that stay reachable but are not promoted in menus, footer or sitemap. */
const UNPROMOTED =
  /^\/(ecology|rivers|warzones|media-corps|portal\/client|lab\/(token|coin|coin-poster))$/i;

// Match what the router matches: any case, percent-encoding and extra slashes.
function normalise(path) {
  let p = String(path).split(/[?#]/)[0];
  try {
    p = decodeURIComponent(p);
  } catch {
    /* keep the raw path */
  }
  return p.replace(/\/{2,}/g, '/').replace(/(.)\/$/, '$1');
}

export const isWithdrawn = (path = '') => WITHDRAWN.test(normalise(path));
export const isPromotable = (path = '') => {
  const p = normalise(path);
  return !WITHDRAWN.test(p) && !UNPROMOTED.test(p);
};

/** Card, wallet and plan solicitations are replaced by DONATIONS_PAUSED_TEXT. */
export const DONATIONS_PAUSED = true;
export const DONATIONS_PAUSED_TEXT =
  'Donations are paused while we confirm our fiscal hosting arrangements.';
