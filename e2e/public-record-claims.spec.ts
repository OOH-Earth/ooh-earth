import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Public records include imported reference points that nobody field-checked, so no public copy may
// call the whole set "verified" or "reviewed".
const BLANKET =
  /verified records|verified atlas|have been reviewed|reviewed before anything is published|visible only to (their|its) creator|renders on the map|saves to the live atlas|see your report alongside/i;
const MIXED = 'community submissions and imported reference points';

test('Home labels its figures as public records and says what they include', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.route('**/functions/fieldStats', (route) =>
    route.fulfill({ json: { verified: 804, leads: 0 } }),
  );
  await page.goto('/');
  // Hero console
  await expect(page.getByText('// public records')).toBeVisible();
  await expect(page.getByText(`Includes ${MIXED}.`)).toBeVisible();
  // Globe ticker
  await page.getByText('Field Pulse').scrollIntoViewIfNeeded();
  await expect(page.getByText('PUBLIC RECORDS', { exact: true }).first()).toBeAttached();
  await expect(page.getByText(`INCLUDES ${MIXED.toUpperCase()}`).first()).toBeAttached();
  // Lower snapshot card (lazy-loaded)
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 900);
  await expect(page.getByText(`public records, including ${MIXED}`)).toBeVisible();
  await expect(page.locator('body')).not.toContainText(BLANKET);
});

for (const path of ['/about', '/what-is-ooh-earth']) {
  test(`${path} describes the records and who can see pending ones`, async ({ page }) => {
    await mockBase44(page, { user: null, locations: {} });
    await page.goto(path);
    await expect(page.getByText(`Records include ${MIXED}.`)).toBeVisible();
    await expect(page.getByText(/authorised reviewers, including moderators/i)).toBeVisible();
    await expect(page.locator('body')).not.toContainText(BLANKET);
  });
}

// Screens behind a tooltip or a sign-in: assert on the source so the claim cannot return unnoticed.
test('no source file brings back a blanket verification claim', () => {
  for (const file of [
    'src/pages/About.jsx',
    'src/pages/WhatIsOohEarth.jsx',
    'src/pages/Report.jsx',
    'src/pages/GraffitiCam.jsx',
    'src/components/ooh/QuickCapture.jsx',
    'src/components/ooh/GraffitiCamera.jsx',
    'src/pages/PortalOps.jsx',
    'src/components/ooh/HeroConsole.jsx',
    'src/components/ooh/MetroKit.jsx',
    'src/components/ooh/FieldStatsHud.jsx',
  ]) {
    expect(readFileSync(file, 'utf8').replace(/\s+/g, ' '), file).not.toMatch(BLANKET);
  }
  expect(readFileSync('src/components/ooh/DashboardDropdown.jsx', 'utf8')).not.toContain(
    "k: 'Verified'",
  );
});
