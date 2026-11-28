import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';
import { mockBase44, ADMIN_USER } from './fixtures/mockBase44';

// Reported on an iPhone with a Dynamic Island: after cataloguing, "Cataloged to atlas" sat
// under the status bar with its close control out of reach, and it never went away.
// Safe-area insets are emulated through the DevTools protocol; this is not a physical device.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMAGE = path.join(__dirname, 'fixtures', 'test-image.png');

const PORTRAIT = { top: 59, bottom: 34, left: 0, right: 0 };
const LANDSCAPE = { top: 0, bottom: 21, left: 59, right: 59 };
const NONE = { top: 0, bottom: 0, left: 0, right: 0 };

const VIEWPORTS = [
  { width: 320, height: 568, insets: { top: 20, bottom: 0, left: 0, right: 0 } },
  { width: 360, height: 640, insets: NONE },
  { width: 390, height: 844, insets: PORTRAIT },
  { width: 393, height: 852, insets: PORTRAIT },
  { width: 412, height: 915, insets: NONE },
  { width: 667, height: 375, insets: NONE },
  { width: 844, height: 390, insets: LANDSCAPE },
  { width: 1366, height: 768, insets: NONE },
];
type Insets = typeof NONE;

async function setInsets(page: Page, insets: Insets) {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride' as any, { insets } as any);
}

async function catalogue(page: Page, { failPhotos = false } = {}) {
  await mockBase44(page, { user: ADMIN_USER, locations: {} });
  await page.route('**/functions/scanAd', (route) =>
    route.fulfill({
      json: { detection: { response: { is_advertising: true, brand_name: 'Shell' } } },
    }),
  );
  if (failPhotos)
    await page.route('**/entities/LocationPhoto*', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 500, json: {} })
        : route.fallback(),
    );
  const creates: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && /\/entities\/Location(\?|$)/.test(request.url()))
      creates.push(request.url());
  });
  await page.goto('/lab/scanner?access_token=mock-admin-token');
  await page.locator('input[type="file"]').first().setInputFiles(IMAGE);
  if (failPhotos) {
    await page.locator('input[type="file"]').first().setInputFiles(IMAGE);
  }
  await page.getByRole('button', { name: /Run detection/i }).click();
  await expect(page.getByText('Shell').first()).toBeVisible();
  await page.getByText('Enter coordinates manually').click();
  await page.getByPlaceholder('Latitude').fill('13.75');
  await page.getByPlaceholder('Longitude').fill('100.5');
  await page.getByRole('button', { name: /Catalog to atlas/i }).click();
  return { creates };
}

// The close control is the stable hook; the toast is the element that holds it.
const closers = (page: Page) => page.locator('button[toast-close]');
const toast = (page: Page) => closers(page).first().locator('..');

/** Everything that matters about the open toast, measured in the page. */
async function measure(page: Page, insets: Insets) {
  return toast(page).evaluate((el, inset) => {
    const box = el.getBoundingClientRect();
    const close = el.querySelector('button[aria-label="Dismiss"]') as HTMLElement;
    const c = close.getBoundingClientRect();
    let blocked = 0;
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 4; j++) {
        const hit = document.elementFromPoint(
          c.left + 1 + ((c.width - 2) * i) / 4,
          c.top + 1 + ((c.height - 2) * j) / 4,
        );
        if (!hit || !(hit === close || close.contains(hit))) blocked++;
      }
    const overlaps = (selector: string) =>
      [...document.querySelectorAll(selector)].some((other) => {
        const o = other.getBoundingClientRect();
        if (!o.width || !o.height) return false;
        return o.left < box.right && o.right > box.left && o.top < box.bottom && o.bottom > box.top;
      });
    return {
      closeSize: Math.round(Math.min(c.width, c.height)),
      closeBlocked: blocked,
      insideSafeArea:
        box.top >= inset.top &&
        box.left >= inset.left &&
        box.right <= innerWidth - inset.right + 0.5 &&
        box.bottom <= innerHeight - inset.bottom + 0.5,
      coversHeader: overlaps('header'),
      coversBottomNav: overlaps('.ooh-mobile-nav'),
      sidewaysScroll: document.documentElement.scrollWidth > innerWidth,
    };
  }, insets);
}

const CLEAR = {
  closeSize: 44,
  closeBlocked: 0,
  insideSafeArea: true,
  coversHeader: false,
  coversBottomNav: false,
  sidewaysScroll: false,
};

for (const { width, height, insets } of VIEWPORTS) {
  test(`confirmation is reachable and dismissable at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await setInsets(page, insets);
    const { creates } = await catalogue(page);
    await expect(toast(page)).toBeVisible();
    await expect.poll(() => measure(page, insets)).toEqual(CLEAR);
    // Announced politely, and it does not take focus.
    await expect(page.getByRole('status').filter({ hasText: 'Cataloged to atlas' })).toHaveCount(1);
    expect(await toast(page).evaluate((el) => el.contains(document.activeElement))).toBe(false);

    await toast(page).getByRole('button', { name: 'Dismiss' }).click();
    await expect(closers(page)).toHaveCount(0);
    // Dismissing leaves the completed submission alone.
    await expect(page.getByText('Cataloged to atlas')).toHaveCount(1);
    expect(creates).toHaveLength(1);
  });
}

test('rotating while the confirmation is open keeps it reachable', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await setInsets(page, PORTRAIT);
  await catalogue(page);
  await expect(toast(page)).toBeVisible();
  await page.setViewportSize({ width: 852, height: 393 });
  await setInsets(page, LANDSCAPE);
  await expect.poll(() => measure(page, LANDSCAPE)).toEqual(CLEAR);
});

test('large text and a long failure message wrap inside the screen, and it stays', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await catalogue(page, { failPhotos: true });
  await page.addStyleTag({ content: 'html { font-size: 24px !important; }' });
  const message = toast(page);
  await expect(message).toContainText(/failed to attach/i);
  await expect
    .poll(() => measure(page, NONE))
    .toMatchObject({ closeBlocked: 0, insideSafeArea: true, sidewaysScroll: false });
  await expect(page.getByRole('alert').filter({ hasText: /failed to attach/i })).toHaveCount(1);
  await page.waitForTimeout(10_000);
  await expect(message).toBeVisible();
});

test('a success confirmation leaves by itself and blocks nothing afterwards', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await setInsets(page, PORTRAIT);
  await catalogue(page);
  await expect(toast(page)).toBeVisible();
  await expect(closers(page)).toHaveCount(0, { timeout: 15_000 });
  const nav = page.locator('.ooh-mobile-nav > *').first();
  expect(
    await nav.evaluate((el) => {
      const b = el.getBoundingClientRect();
      const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      return !!hit && el.contains(hit);
    }),
  ).toBe(true);
});
