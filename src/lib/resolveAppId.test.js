import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAppId, LIVE_APP_ID } from './resolveAppId.js';

const BACKUP = '6a6748e009b947cb29591871';

test('production build keeps the production fallback when the variable is omitted', () => {
  assert.equal(resolveAppId({ envId: '', dev: false }), LIVE_APP_ID);
  assert.equal(resolveAppId({ envId: undefined, dev: false }), LIVE_APP_ID);
});

test('a build with an explicit id uses it, dev or not', () => {
  assert.equal(resolveAppId({ envId: BACKUP, dev: false }), BACKUP);
  assert.equal(resolveAppId({ envId: BACKUP, dev: true }), BACKUP);
});

test('dev server with no id fails closed with setup instructions (does not fall back to production)', () => {
  assert.throws(() => resolveAppId({ envId: '', dev: true }), /VITE_BASE44_APP_ID/);
  assert.throws(() => resolveAppId({ envId: '   ', dev: true }), /BACKUP/);
});

test('dev server pointed at production needs an explicit opt-in', () => {
  assert.throws(() => resolveAppId({ envId: LIVE_APP_ID, dev: true }), /PRODUCTION/);
  assert.throws(
    () => resolveAppId({ envId: LIVE_APP_ID, dev: true, allowProduction: 'yes' }),
    /PRODUCTION/,
  );
  assert.equal(
    resolveAppId({ envId: LIVE_APP_ID, dev: true, allowProduction: 'true' }),
    LIVE_APP_ID,
  );
});
