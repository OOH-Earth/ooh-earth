import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// The bottom navigation must be one keyboard stop per button (the icon wrappers used to carry
// tabindex=0 from framer-motion's whileTap) and must expose the current page.
const nav = 'nav[aria-label="Mobile navigation"]';
const LABELS = ['Home', 'Map', 'Report', 'Channel', 'Ad Scanner', 'Graffiti Cam', 'Console'];

test('bottom tabs: exactly one keyboard stop per button, none unnamed', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-chromium', 'phone bottom bar');
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  await expect(page.locator(nav)).toBeVisible({ timeout: 20_000 });
  const stops = await page
    .locator(nav)
    .evaluate((n) =>
      [...n.querySelectorAll('*')]
        .filter((e) => (e as HTMLElement).tabIndex >= 0)
        .map((e) => `${e.tagName}:${e.getAttribute('aria-label') ?? ''}`),
    );
  expect(stops).toEqual(LABELS.map((l) => `BUTTON:${l}`));
  // real keyboard: Tab from the first button visits each button once, in order
  await page.locator(nav).getByRole('button', { name: 'Home' }).focus();
  const visited = ['Home'];
  for (let i = 1; i < LABELS.length; i++) {
    await page.keyboard.press('Tab');
    visited.push(
      await page.evaluate(
        () =>
          document.activeElement?.getAttribute('aria-label') ??
          document.activeElement?.tagName ??
          '',
      ),
    );
  }
  expect(visited).toEqual(LABELS);
});

const MEMBER = {
  id: 'member-1',
  email: 'member@oohearth.test',
  role: 'user',
  access: 'member',
  agency: false,
  full_name: 'Test Member',
  created_date: '2026-01-15T00:00:00.000Z',
};

// Public tabs load signed out. The scanner, graffiti camera and console routes are behind a
// sign-in gate (a signed-out visit redirects to /login), so those use a signed-in mock member.
for (const [path, label, signedIn] of [
  ['/', 'Home', false],
  ['/map', 'Map', false],
  ['/report', 'Report', false],
  ['/channel', 'Channel', false],
  ['/lab/scanner', 'Ad Scanner', true],
  ['/lab/graffiti-cam', 'Graffiti Cam', true],
  ['/dashboard', 'Console', true],
] as const) {
  test(`bottom tabs: ${label} is the only aria-current page on ${path}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'phone bottom bar');
    await mockBase44(page, { user: signedIn ? MEMBER : null, locations: {} });
    await page.goto(signedIn ? `${path}?access_token=mock-member-token` : path);
    await expect(page.locator(nav)).toBeVisible({ timeout: 20_000 });
    // Poll so a late redirect or render cannot race the assertion.
    await expect
      .poll(
        () =>
          page
            .locator(`${nav} [aria-current="page"]`)
            .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))),
        { timeout: 10_000 },
      )
      .toEqual([label]);
  });
}

for (const path of ['/about', '/contact', '/mapping', '/no-such-page']) {
  test(`bottom tabs: no aria-current on ${path} (not a tab destination)`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'phone bottom bar');
    await mockBase44(page, { user: null, locations: {} });
    await page.goto(path);
    await expect(page.locator(nav)).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(`${nav} [aria-current]`)).toHaveCount(0);
  });
}

test('bottom tabs: a child route of a tab keeps that tab current', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-chromium', 'phone bottom bar');
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/map/anything');
  await expect(page.locator(nav)).toBeVisible({ timeout: 20_000 });
  const current = await page
    .locator(`${nav} [aria-current="page"]`)
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(current).toEqual(['Map']);
});
