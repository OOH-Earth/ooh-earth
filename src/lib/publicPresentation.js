// Public-presentation switches prepared for funder/backer review (2026-12-17).
// Hiding is presentation only: routes, wallet addresses, contracts, funding records
// and the Treasury Console are untouched. Set a flag back to restore that surface.
// Each change to these values needs the owner's sign-off before release.

/** Token, Zora and crypto-treasury promotion (footer, menus, Home, Campaign, Support). */
export const SHOW_CRYPTO_PROMOTION = false;

/** Pages withdrawn from public view: their direct URLs show a neutral notice. Code is kept. */
const WITHDRAWN =
  /^\/(capital\/.*|investor-access|zora|inhome|trash|card|journey|guides|store(\/(?!admin).*)?)\/?$/;
/** Pages that stay reachable but are not promoted in menus, footer or sitemap. */
const UNPROMOTED = /^\/(ecology|rivers|warzones|media-corps)\/?$/;

export const isWithdrawn = (path = '') => WITHDRAWN.test(path);
export const isPromotable = (path = '') => {
  const p = String(path).split(/[?#]/)[0];
  return !WITHDRAWN.test(p) && !UNPROMOTED.test(p);
};

/** Card, wallet and plan solicitations are replaced by DONATIONS_PAUSED_TEXT. */
export const DONATIONS_PAUSED = true;
export const DONATIONS_PAUSED_TEXT =
  'Donations are paused while we confirm our fiscal hosting arrangements.';
