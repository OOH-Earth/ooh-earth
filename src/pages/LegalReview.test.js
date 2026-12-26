// Offline guard for the legal REVIEW page (npm run test:legal-review).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const app = readFileSync('src/App.jsx', 'utf8');
const page = readFileSync('src/pages/LegalReview.jsx', 'utf8');

test('route exists only behind the exact build flag, as a literal compare', () => {
  assert.match(app, /VITE_LEGAL_REVIEW_PREVIEW === 'on'/);
  assert.match(app, /LEGAL_REVIEW \? lazy\(/);
  assert.match(app, /\{LEGAL_REVIEW && <Route path="\/legal-review"/);
});

test('page is not in sitemap, menu, footer or feature registry', () => {
  for (const f of [
    'public/sitemap.xml',
    'src/components/ooh/NavMenu.jsx',
    'src/components/ooh/SiteFooter.jsx',
    'src/lib/featureRegistry.js',
  ])
    if (existsSync(f)) assert.ok(!readFileSync(f, 'utf8').includes('legal-review'), f);
});

test('draft banner is present, noindex is set, and no effective-terms or invented facts appear', () => {
  assert.ok(page.includes('Draft for owner/legal review—not effective terms'));
  assert.match(page, /noindex,nofollow/);
  assert.match(page, /querySelector\('meta\[name="robots"\]'\)/); // replaces the site-wide tag, never adds a second
  for (const bad of [
    'registered charity',
    'incorporated in',
    ' Ltd',
    ' LLC',
    'we guarantee',
    '100% secure',
    'GDPR compliant',
  ])
    assert.ok(!page.includes(bad), `contains "${bad}"`);
  assert.ok(page.includes('operator') && page.includes('to be confirmed'));
});

test('every code path the facts table cites exists in the repo', () => {
  const cited = [...page.matchAll(/source: '([^']+)'/g)].flatMap((m) => m[1].split(/[,;]\s*/));
  for (const c of cited) {
    const p = c.replace(/\s*\(.*\)$/, '').trim();
    if (!/^(src|base44|e2e|LICENSE)/.test(p)) continue;
    assert.ok(
      existsSync(p) || existsSync(`src/pages/${p.replace(/^src\/pages\//, '')}`),
      `missing: ${p}`,
    );
  }
});
