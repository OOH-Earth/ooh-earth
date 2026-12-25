// Build-target guard: proves which Base44 app a built frontend talks to.
//
// Why this exists: src/lib/resolveAppId.js deliberately falls back to the PRODUCTION app id when
// VITE_BASE44_APP_ID is omitted (custom-domain/PWA safety). A fallback is therefore NOT evidence of
// intentional targeting. A BACKUP build made without the variable served production's app id for
// the SDK, the API and the auth login, and Base44 rejected the sign-in ("Domain is not valid").
// This guard makes the intended target explicit and checks the built bundle, never a label.
//
// Output policy: only the two public app ids, the target name and variable NAMES are ever printed.
// Variable values are never echoed (a value could be a secret pasted into the wrong variable).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const APP_IDS = Object.freeze({
  backup: '6a6748e009b947cb29591871',
  production: '6a62213cff3ccbca88c04ff5',
});

// Hosts an explicit VITE_BASE44_APP_BASE_URL may point at, per target.
export const ALLOWED_BASE_URL_HOSTS = Object.freeze({
  backup: ['ooh-earth-backup.base44.app'],
  production: ['oohearth.app', 'www.oohearth.app', 'oohearth.base44.app'],
});

export const TARGETS = Object.keys(APP_IDS);
const ID_RE = /^[0-9a-f]{24}$/;
// Only this repo's two public app ids are ever echoed; any other value (even 24-hex) is not.
const shown = (v) =>
  Object.values(APP_IDS).includes(String(v)) ? String(v) : '<not a known app id>';

export function appIdFor(target) {
  if (!APP_IDS[target]) throw new Error(`Unknown target. Use one of: ${TARGETS.join(', ')}`);
  return APP_IDS[target];
}

// Build-time environment check. Requires an EXPLICIT target and an explicit, matching app id.
export function verifyBuildEnv(target, env = process.env) {
  const want = appIdFor(target);
  const got = (env.VITE_BASE44_APP_ID || '').trim();
  if (!got) {
    throw new Error(
      `VITE_BASE44_APP_ID is not set for a ${target} build. It must be set explicitly to ${want}; the production fallback is not accepted as targeting.`,
    );
  }
  if (got !== want) {
    throw new Error(
      `VITE_BASE44_APP_ID (${shown(got)}) does not match the ${target} app id (${want}).`,
    );
  }
  const base = (env.VITE_BASE44_APP_BASE_URL || '').trim();
  if (base) {
    let url;
    try {
      url = new URL(base);
    } catch {
      throw new Error('VITE_BASE44_APP_BASE_URL is set but is not a valid URL.');
    }
    if (url.username || url.password) {
      throw new Error('VITE_BASE44_APP_BASE_URL must not contain credentials.');
    }
    if (url.protocol !== 'https:' || !ALLOWED_BASE_URL_HOSTS[target].includes(url.host)) {
      throw new Error(
        `VITE_BASE44_APP_BASE_URL host ${url.host} is not allowed for a ${target} build (allowed: ${ALLOWED_BASE_URL_HOSTS[target].join(', ')}).`,
      );
    }
  }
  const fv = (env.VITE_BASE44_FUNCTIONS_VERSION || '').trim();
  if (fv && !/^[A-Za-z0-9._-]{1,40}$/.test(fv)) {
    throw new Error('VITE_BASE44_FUNCTIONS_VERSION has an unexpected format.');
  }
}

// Reads the built bundle. The SDK app id reaches the app through one call site:
//   resolveAppId({ envId: <value>, ... })   (value is "<24 hex>" when set, `void 0` when omitted)
export function inspectDist(dist) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const entries = [
    ...new Set([...html.matchAll(/assets\/(index-[A-Za-z0-9_-]+\.js)/g)].map((m) => m[1])),
  ];
  if (!entries.length) throw new Error('No entry bundle referenced by index.html.');
  for (const entry of entries) {
    const js = readFileSync(join(dist, 'assets', entry), 'utf8');
    const sites = [...js.matchAll(/envId:("([0-9a-f]{24})"|void 0)/g)].map((m) => m[2] || 'unset');
    // The sign-in/sign-out host: `window.location.origin` when unset, a literal when the build set
    // VITE_BASE44_APP_BASE_URL (from the shell or any .env* file).
    const bases = [...js.matchAll(/appBaseUrl:(?:typeof window\b|(["'`])(.*?)\1)/g)].map(
      (m) => m[2] || '',
    );
    if (sites.length) return { entry, sites, bases };
  }
  throw new Error(
    'Could not find the SDK app-id wiring in the entry bundle (bundle shape changed?). Failing closed.',
  );
}

// Bundle check: the baked-in app id must equal the target's id. `unset` (the production fallback)
// is never accepted, for any target, because it proves nothing about intent.
export function verifyDist(dist, target) {
  const want = appIdFor(target);
  const { entry, sites, bases } = inspectDist(dist);
  if (sites.includes('unset')) {
    throw new Error(
      `Entry ${entry}: no app id is baked in (VITE_BASE44_APP_ID was omitted, so the build would fall back to PRODUCTION). Rebuild with BUILD_TARGET=${target} VITE_BASE44_APP_ID=${want}.`,
    );
  }
  const wrong = sites.filter((s) => s !== want);
  if (wrong.length || !sites.length) {
    throw new Error(
      `Entry ${entry}: baked app id ${[...new Set(sites)].join(',')} is not the ${target} app id (${want}).`,
    );
  }
  if (!bases.length) {
    throw new Error(
      `Entry ${entry}: could not find the auth base URL wiring (bundle shape changed?). Failing closed.`,
    );
  }
  for (const base of bases.filter(Boolean)) {
    let url;
    try {
      url = new URL(base);
    } catch {
      url = null;
    }
    const ok =
      url &&
      !url.username &&
      !url.password &&
      url.protocol === 'https:' &&
      ALLOWED_BASE_URL_HOSTS[target].includes(url.host);
    if (!ok) {
      // The value is not echoed: it could be a secret pasted into the wrong variable.
      throw new Error(
        `Entry ${entry}: the baked auth base URL is not an allowed ${target} host (check VITE_BASE44_APP_BASE_URL in the shell and .env* files).`,
      );
    }
  }
  return { entry, appId: want };
}
