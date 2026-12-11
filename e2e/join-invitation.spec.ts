import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// Optional join invitation: eligibility, suppression, dismissal, auth return.
// Uses a fake clock so the 25s calm-browsing delay costs nothing.

const USER = { id: 'u1', email: 'm@example.test', full_name: 'Member', role: 'user' };

async function open(page: Page, path: string, user: unknown = null) {
  await page.clock.install();
  await mockBase44(page, { user } as MockDb);
  await page.goto(path);
  await page.waitForLoadState('domcontentloaded');
  // Let the lazy route mount (so its timers start) before the fake clock advances.
  await expect(page.locator('h1, h2, main, canvas').first()).toBeAttached({ timeout: 15000 });
}
const card = (page: Page) => page.getByTestId('join-invitation');
const wait = (page: Page, ms: number) => page.clock.fastForward(ms);

test.describe('Join invitation', () => {
  test('is not shown immediately; appears after a calm delay on /about', async ({ page }) => {
    await open(page, '/about');
    await wait(page, 5000);
    await expect(card(page)).toHaveCount(0);
    await wait(page, 21000);
    await expect(card(page)).toBeVisible();
    await expect(card(page).getByRole('heading', { name: 'Join the field crew' })).toBeVisible();
    await expect(card(page).getByRole('link', { name: /Join OOH Earth/ })).toBeVisible();
    // Non-modal: no dialog semantics, page remains scrollable/interactive.
    await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
  });

  for (const path of ['/report', '/map', '/login', '/register', '/scan']) {
    test(`never appears on ${path}`, async ({ page }) => {
      await open(page, path);
      await wait(page, 40000);
      await expect(card(page)).toHaveCount(0);
    });
  }

  test('never appears for a signed-in user', async ({ page }) => {
    await open(page, '/about?access_token=mock-user-token', USER);
    await wait(page, 40000);
    await expect(card(page)).toHaveCount(0);
  });

  test('Explore first closes at once and the dismissal persists across reload', async ({
    page,
  }) => {
    await open(page, '/about');
    await wait(page, 26000);
    await card(page).getByRole('button', { name: 'Explore first' }).click();
    await expect(card(page)).toHaveCount(0);
    await page.reload();
    await wait(page, 40000);
    await expect(card(page)).toHaveCount(0);
  });

  test('Close button works and is a labelled 44px target', async ({ page }) => {
    await open(page, '/what-is-ooh-earth');
    await wait(page, 26000);
    const close = card(page).getByRole('button', { name: 'Close' });
    const box = await close.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await close.click();
    await expect(card(page)).toHaveCount(0);
  });

  test('unavailable storage still dismisses and does not repeat', async ({ page }) => {
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      const get = Storage.prototype.getItem;
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === 'ooh_join_invite_v1') throw new Error('blocked');
        return set.call(this, k, v);
      };
      Storage.prototype.getItem = function (k: string) {
        if (k === 'ooh_join_invite_v1') throw new Error('blocked');
        return get.call(this, k);
      };
    });
    await open(page, '/about');
    await wait(page, 26000);
    await card(page).getByRole('button', { name: 'Close' }).click();
    await expect(card(page)).toHaveCount(0);
    await wait(page, 60000);
    await expect(card(page)).toHaveCount(0);
  });

  test('stays hidden while a dialog is open, then retries', async ({ page }) => {
    await open(page, '/about');
    await page.evaluate(() => {
      const d = document.createElement('div');
      d.setAttribute('role', 'dialog');
      d.id = 'fake-dialog';
      document.body.appendChild(d);
    });
    await wait(page, 26000);
    await expect(card(page)).toHaveCount(0);
    await page.evaluate(() => document.getElementById('fake-dialog')?.remove());
    await wait(page, 11000);
    await expect(card(page)).toBeVisible();
  });

  test('Join links to /register with a validated internal returnTo', async ({ page }) => {
    await open(page, '/about');
    await wait(page, 26000);
    const href = await card(page)
      .getByRole('link', { name: /Join OOH Earth/ })
      .getAttribute('href');
    expect(href).toBe('/register?returnTo=%2Fabout');
    await card(page)
      .getByRole('link', { name: /Join OOH Earth/ })
      .click();
    await page.clock.resume();
    await expect(page).toHaveURL(/\/register\?returnTo=%2Fabout$/);
    // Cancelling (back) leaves browsing usable.
    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
  });

  test('is hidden in short landscape (no room to spare)', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await open(page, '/about');
    await wait(page, 60000);
    await expect(card(page)).toHaveCount(0);
  });

  test('does not stack with the contextual nudge', async ({ page }) => {
    await open(page, '/');
    await wait(page, 40000);
    await expect(card(page)).toHaveCount(0);
  });
});
