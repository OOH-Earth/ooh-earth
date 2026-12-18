import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAnalyticsAllowed, normalizeMode } from './analyticsConsent.js';

test('default mode keeps current behaviour: collect', () => {
  assert.equal(resolveAnalyticsAllowed({}), true);
  assert.equal(resolveAnalyticsAllowed({ mode: 'bogus' }), true);
});
test('off never collects, even with a stored grant', () => {
  assert.equal(resolveAnalyticsAllowed({ mode: 'off', stored: 'granted' }), false);
});
test('consent mode needs an explicit grant', () => {
  assert.equal(resolveAnalyticsAllowed({ mode: 'consent' }), false);
  assert.equal(resolveAnalyticsAllowed({ mode: 'consent', stored: 'denied' }), false);
  assert.equal(resolveAnalyticsAllowed({ mode: 'consent', stored: 'granted' }), true);
});
test('Global Privacy Control and Do Not Track win over grant and default', () => {
  assert.equal(resolveAnalyticsAllowed({ mode: 'on', gpc: true }), false);
  assert.equal(resolveAnalyticsAllowed({ mode: 'consent', stored: 'granted', gpc: true }), false);
  assert.equal(resolveAnalyticsAllowed({ mode: 'on', dnt: '1' }), false);
});
test('a stored denial opts out in default mode', () => {
  assert.equal(resolveAnalyticsAllowed({ mode: 'on', stored: 'denied' }), false);
});
test('normalizeMode is case-insensitive and defaults to on', () => {
  assert.equal(normalizeMode(' OFF '), 'off');
  assert.equal(normalizeMode(undefined), 'on');
});
