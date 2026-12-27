import { test, expect, type Page } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

const robots = (page: Page) => page.locator('meta[name="robots"]');

async function expectNotFound(page: Page) {
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(robots(page)).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page).toHaveTitle('Page not found — OOH Earth');
  await expect(page.getByRole('link', { name: 'Open the map' })).toHaveAttribute('href', '/map');
  await expect(page.getByRole('link', { name: 'About OOH Earth' })).toHaveAttribute(
    'href',
    '/about',
  );
  await expect(page.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
  await expect(page.getByRole('main')).toContainText('Page not found');
  await expect(page.locator('body')).not.toContainText(/builder|admin note/i);
}

for (const path of ['/privacy', '/terms', '/no/such/page', '/%E2%9C%93%20x']) {
  test(`direct visit to ${path} is a plain, unindexed not-found page`, async ({ page }) => {
    await mockBase44(page, { user: null, locations: {} });
    await page.goto(path);
    await expectNotFound(page);
    expect(new URL(page.url()).pathname).not.toBe('/');
  });
}

test('an admin sees no builder note either', async ({ page }) => {
  await mockBase44(page, {
    user: { id: 'u1', email: 'a@example.test', role: 'admin' },
    locations: {},
  });
  await page.goto('/privacy');
  await expectNotFound(page);
});

test('in-app navigation applies noindex and leaving restores indexing', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  await expect(robots(page)).toHaveAttribute('content', 'index, follow');
  await page.evaluate(() => {
    history.pushState({}, '', '/still-missing');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expectNotFound(page);
  await page.getByRole('link', { name: 'About OOH Earth' }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(robots(page)).toHaveAttribute('content', 'index, follow');
});
