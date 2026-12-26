import { test, expect, type Page } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Fail one built chunk, as a dropped connection would, and check what survives.
async function failChunk(page: Page, name: string) {
  let requests = 0;
  await page.route(new RegExp(`/assets/${name}-[\\w-]+\\.js$`), (route) => {
    requests += 1;
    return route.abort('connectionclosed');
  });
  return () => requests;
}

test.describe('failed lazy loads', () => {
  test.beforeEach(async ({ page }) => {
    await mockBase44(page, { user: null, locations: {} });
  });

  test('a failed route shows a retry and never reloads by itself', async ({ page }) => {
    const requests = await failChunk(page, 'About');
    let loads = 0;
    page.on('load', () => (loads += 1));
    await page.goto('/about');
    await expect(page.getByRole('alert')).toContainText('This page did not load.');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await page.waitForTimeout(1500);
    expect(loads).toBe(1);

    await page.unroute(/\/assets\/About-[\w-]+\.js$/);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(requests()).toBeGreaterThan(0);
  });

  test('one failed Home section leaves the rest of the page', async ({ page }) => {
    await failChunk(page, 'CampaignAtlas');
    await page.goto('/');
    await expect(page.getByText('This section did not load.')).toBeAttached();
    await expect(page.locator('footer')).toBeAttached();
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('a failed Command Center keeps what was typed', async ({ page }) => {
    await failChunk(page, 'CommandCenter');
    await page.goto('/map');
    const field = page.getByRole('textbox', { name: 'Search map' });
    await field.fill('unsent note');
    await page.getByRole('button', { name: 'Command', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('This page has not changed.');
    await expect(field).toHaveValue('unsent note');
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(field).toHaveValue('unsent note');
  });
});
