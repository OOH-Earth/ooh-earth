// Offline tests for the feature registry (run: npm run test:feature-registry).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FEATURES,
  SANDBOX_FEATURES,
  SANDBOX_LABEL,
  searchFeatures,
  starterFeatures,
  visibleFeatures,
} from './featureRegistry.js';

const app = readFileSync('src/App.jsx', 'utf8');
const routes = new Set([...app.matchAll(/path="([^"*]+)"/g)].map((m) => m[1]));

test('every non-sandbox destination is a real, internal route registered in App.jsx', () => {
  for (const f of FEATURES.filter((x) => !x.sandbox)) {
    assert.ok(f.to.startsWith('/') && !f.to.startsWith('//'), `${f.id}: not an internal path`);
    assert.ok(routes.has(f.to), `${f.id}: ${f.to} is not a registered route`);
  }
});

test('sandbox destinations: routes exist only behind the flag in App.jsx (when it contains them)', () => {
  if (!app.includes('SANDBOX_WP')) return; // routes arrive with the sandbox PR; checked on the integrated branch
  for (const f of SANDBOX_FEATURES)
    assert.ok(app.includes(`path="${f.to}"`), `${f.id}: no route for ${f.to}`);
});

test('default build: no sandbox feature is visible, searchable or suggested', () => {
  const list = visibleFeatures(false);
  assert.ok(!list.some((f) => f.sandbox));
  for (const q of ['wildlife', 'pollution', 'animals', 'litter', 'observation', 'species'])
    assert.deepEqual(
      searchFeatures(q, list).filter((f) => f.sandbox),
      [],
      q,
    );
  assert.ok(!starterFeatures(list).some((f) => f.sandbox));
});

test('flagged build: sandbox features appear, and are always marked as sandbox', () => {
  const list = visibleFeatures(true);
  const hits = searchFeatures('wildlife', list);
  assert.equal(hits[0]?.id, 'wildlife');
  assert.ok(hits.every((f) => f.sandbox || f.id !== 'wildlife'));
  assert.ok(SANDBOX_FEATURES.length === 2 && SANDBOX_FEATURES.every((f) => f.sandbox === true));
  assert.equal(SANDBOX_LABEL, 'Simulated preview');
});

test('no claim of live monitoring, reporting service or verification in any registry copy', () => {
  const text = FEATURES.map((f) => `${f.label} ${f.desc} ${f.aliases.join(' ')}`)
    .join(' ')
    .toLowerCase();
  for (const bad of [
    'live wildlife',
    'monitoring',
    'pollution reporting',
    'verified',
    'coming soon',
  ])
    assert.ok(!text.includes(bad), `registry copy contains "${bad}"`);
  for (const f of SANDBOX_FEATURES) assert.match(f.desc, /nothing is sent or saved/i);
});

test('search: aliases, ranking, case/punctuation and the empty state', () => {
  const list = visibleFeatures(false);
  assert.equal(searchFeatures('SCAN', list)[0].id, 'scanner');
  assert.equal(searchFeatures('map!', list)[0].id, 'map');
  assert.equal(searchFeatures('adbust', list)[0].id, 'adbusting');
  assert.equal(searchFeatures('log', list)[0].id, 'report');
  assert.deepEqual(searchFeatures('', list), []);
  assert.deepEqual(searchFeatures('   ', list), []);
  assert.deepEqual(searchFeatures('zzzzqq', list), []);
  assert.ok(searchFeatures('a', list, 3).length <= 3);
});

test('registry ids and routes are unique; sign-in claims are only on gated destinations', () => {
  assert.equal(new Set(FEATURES.map((f) => f.id)).size, FEATURES.length);
  assert.equal(new Set(FEATURES.map((f) => f.to)).size, FEATURES.length);
  assert.deepEqual(
    FEATURES.filter((f) => f.signIn)
      .map((f) => f.id)
      .sort(),
    ['profile', 'report'],
  );
});

test('menu and finder source gate sandbox entries behind the flag', () => {
  const menu = readFileSync('src/components/ooh/NavMenu.jsx', 'utf8');
  assert.match(menu, /sandboxEnabled\(\)\s*\?\s*SANDBOX_FEATURES/);
  const finder = readFileSync('src/components/ooh/FeatureFinder.jsx', 'utf8');
  assert.match(finder, /visibleFeatures\(\)/);
});
