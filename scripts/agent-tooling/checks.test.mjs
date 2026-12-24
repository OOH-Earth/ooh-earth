// Dry-run fixtures. Synthetic data only; no network, no real records, no deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { APP_IDS, verifyDist } from '../build-target.mjs';
import { checkRawHtml, checkRecord, policyFlags } from './checks.mjs';
import { ownedShare } from './hit-sweep.mjs';

const good = () => ({
  status: 'live-verified',
  candidate: { sha: 'aaaaaaa', author: 'session-a' },
  review: { sha: 'aaaaaaa', reviewer: 'session-b' },
  ci: { sha: 'aaaaaaa', conclusion: 'success' },
  serving: { sha: 'aaaaaaa', observed_at: '2026-01-01T00:00:00Z' },
  findings: [],
  tests: [],
});
const has = (record, re) => assert.match(checkRecord(record).join('\n'), re);

test('a complete record passes', () => assert.deepEqual(checkRecord(good()), []));

test('1. wrong BACKUP app id in the built bundle', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dist-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), '<script src="/assets/index-x.js"></script>');
  writeFileSync(join(dir, 'assets/index-x.js'), `r({envId:"${APP_IDS.production}"})`);
  assert.throws(() => verifyDist(dir, 'backup'), /is not the backup app id/);
  writeFileSync(join(dir, 'assets/index-x.js'), 'r({envId:void 0})');
  assert.throws(() => verifyDist(dir, 'backup'), /fall back to PRODUCTION/);
  rmSync(dir, { recursive: true });
});

test('2. stale reviewed SHA', () =>
  has({ ...good(), review: { sha: 'bbbbbbb', reviewer: 'session-b' } }, /stale review/));

test('3. a control that passes at its centre but not across its area', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(
    `<button id="b" style="position:absolute;left:0;top:0;width:100px;height:40px">ok</button>
     <div style="position:absolute;left:65px;top:0;width:60px;height:40px"></div>`,
  );
  await page.locator('#b').click(); // the centre-only test passes
  const share = await ownedShare(page.locator('#b'));
  await browser.close();
  assert.ok(share < 1, `expected a partly covered control, got ${share}`);
});

test('4. a spec that registers no tests is not collected', () => {
  const dir = mkdtempSync(join(tmpdir(), 'collect-'));
  mkdirSync(join(dir, 'e2e'));
  symlinkSync(resolve('node_modules'), join(dir, 'node_modules'));
  writeFileSync(
    join(dir, 'playwright.config.ts'),
    `export default { testDir: './e2e', projects: [{ name: 'chromium' }, { name: 'mobile-chromium', testMatch: [] }] };`,
  );
  writeFileSync(
    join(dir, 'e2e/ok.spec.ts'),
    `import { test } from '@playwright/test'; test('a', () => {});`,
  );
  writeFileSync(join(dir, 'e2e/lost.spec.ts'), `export {};`);
  cpSync('scripts/check-test-collection.mjs', join(dir, 'collect.mjs'));
  let output = '';
  try {
    execFileSync('node', ['collect.mjs'], { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
  } catch (error) {
    output = `${error.stdout}${error.stderr}`;
  }
  rmSync(dir, { recursive: true });
  assert.match(output, /lost\.spec\.ts/);
});

test('5. a candidate-only finding described as a live incident', () => {
  const finding = { id: 'F1', scope: 'live', verified_on_sha: 'ccccccc' };
  has({ ...good(), findings: [finding] }, /called live/);
  assert.deepEqual(checkRecord({ ...good(), findings: [{ ...finding, scope: 'candidate' }] }), []);
});

test('6. restore overlapping artifact verification', () =>
  has(
    {
      ...good(),
      backup: {
        restore_owner: 'session-a',
        verification_finished: '2026-01-01T10:10:00Z',
        restore_started: '2026-01-01T10:05:00Z',
      },
    },
    /restore began before/,
  ));

test('7. anonymous submission becoming sign-in-only', () => {
  const diff = `+++ b/h.ts\n+    if (!user) return Response.json({ code: 'SIGN_IN_REQUIRED' }, { status: 401 });`;
  assert.ok(policyFlags(diff).includes('anonymity'));
  assert.deepEqual(policyFlags('+const gap = 4;'), []);
});

test('8. raw HTML disagreeing with the rendered page', () => {
  const raw = '<title>Home</title><meta name="robots" content="index, follow">';
  const problems = checkRawHtml(raw, { robots: 'noindex', title: 'Page not found' });
  assert.equal(problems.length, 2);
});
