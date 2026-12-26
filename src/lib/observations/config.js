// Wildlife / Pollution sandbox: master switch.
//
// The /wildlife and /pollution routes are registered ONLY when the build sets
// VITE_SANDBOX_WILDLIFE_POLLUTION=on. Any other value, or no value, leaves them out, so an
// accidental merge or a production build serves the normal not-found page. There is no runtime
// override (no query string, localStorage or cookie), by design: the switch fails closed.
//
// Everything behind it is MOCKED: nothing here calls a Base44 entity, function or upload.
export const SANDBOX_ENV_KEY = 'VITE_SANDBOX_WILDLIFE_POLLUTION';

/** @param {Record<string, unknown>} [env] */
export function sandboxEnabled(env) {
  const e =
    env ?? (typeof import.meta !== 'undefined' && /** @type {any} */ (import.meta).env) ?? {};
  return e?.[SANDBOX_ENV_KEY] === 'on'; // exact, same rule as the literal compare in App.jsx
}
