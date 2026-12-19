// Decides which Base44 app a build talks to. Pure so it can be unit-tested with node --test.
//
// Production builds keep the public production id as a last-resort fallback (the hosting
// environment may omit the Vite variable). The local dev server must NOT silently do the same:
// `npm run dev` with no configuration used to read and write the PRODUCTION backend.
export const LIVE_APP_ID = '6a62213cff3ccbca88c04ff5';

export const DEV_SETUP_MESSAGE = [
  'OOH Earth dev server: no backend selected, so nothing was loaded.',
  'Set VITE_BASE44_APP_ID in .env.local to the BACKUP/sandbox app id (see .env.example and CONTRIBUTING.md), then restart `npm run dev`.',
  'Do not point a dev server at production. If a maintainer really needs that, also set VITE_ALLOW_PRODUCTION_BACKEND=true.',
].join('\n');

export function resolveAppId({ envId, dev, allowProduction }) {
  const id = (envId || '').trim();
  if (!dev) return id || LIVE_APP_ID;
  if (!id) throw new Error(DEV_SETUP_MESSAGE);
  if (id === LIVE_APP_ID && String(allowProduction) !== 'true') {
    throw new Error(
      'OOH Earth dev server: VITE_BASE44_APP_ID is the PRODUCTION app. Use the BACKUP/sandbox id, or set VITE_ALLOW_PRODUCTION_BACKEND=true if a maintainer intends this.',
    );
  }
  return id;
}
