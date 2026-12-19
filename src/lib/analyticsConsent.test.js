import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAnalyticsAllowed, normalizeMode, analyticsAllowed } from './analyticsConsent.js';

test('default (unset or unknown mode) is consent: nothing is collected without a grant', () => {
  assert.equal(normalizeMode(undefined), 'consent');
  assert.equal(normalizeMode('bogus'), 'consent');
  assert.equal(resolveAnalyticsAllowed({}), false);
  assert.equal(resolveAnalyticsAllowed({ mode: 'bogus' }), false);
  assert.equal(resolveAnalyticsAllowed({ stored: null }), false);
});
test('off never collects, even with a stored grant', () => {
  assert.equal(resolveAnalyticsAllowed({ mode: 'off', stored: 'granted' }), false);
});
test('consent mode needs an explicit grant; denial wins', () => {
  assert.equal(resolveAnalyticsAllowed({ mode: 'consent' }), false);
  assert.equal(resolveAnalyticsAllowed({ mode: 'consent', stored: 'denied' }), false);
  assert.equal(resolveAnalyticsAllowed({ mode: 'consent', stored: 'granted' }), true);
});
test('Global Privacy Control and Do Not Track win over a grant', () => {
  assert.equal(resolveAnalyticsAllowed({ mode: 'consent', stored: 'granted', gpc: true }), false);
  assert.equal(resolveAnalyticsAllowed({ mode: 'on', gpc: true }), false);
  assert.equal(resolveAnalyticsAllowed({ mode: 'on', dnt: '1' }), false);
});
test("explicit 'on' keeps the previous behaviour; a stored denial opts out", () => {
  assert.equal(resolveAnalyticsAllowed({ mode: 'on' }), true);
  assert.equal(resolveAnalyticsAllowed({ mode: 'on', stored: 'denied' }), false);
});
test('normalizeMode is case-insensitive', () => {
  assert.equal(normalizeMode(' OFF '), 'off');
  assert.equal(normalizeMode('On'), 'on');
});
test('storage failure fails closed in the shipped default', () => {
  const orig = globalThis.localStorage;
  globalThis.localStorage = {
    getItem() {
      throw new Error('blocked');
    },
  };
  try {
    assert.equal(analyticsAllowed(), false);
  } finally {
    if (orig === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = orig;
  }
});
