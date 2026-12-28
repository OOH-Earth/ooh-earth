import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Negative route tests for an ordinary build: the drafts are not reachable or linked.
test.skip(
  process.env.VITE_LEGAL_PREVIEW === 'on',
  'preview build deliberately includes the drafts',
);

for (const path of ['/privacy', '/terms', '/contributor-agreement', '/request-removal']) {
  test(`${path} is not published`, async ({ page }) => {
    await mockBase44(page, { user: null, locations: {} });
    await page.goto(path);
    await expect(page.getByRole('heading', { name: /404|Page not found/ })).toBeVisible();
    await expect(page.getByText(/Draft for review/i)).toHaveCount(0);
  });
}

test('nothing links to the unpublished pages', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  await expect(page.locator('footer')).toBeVisible();
  await expect(
    page.locator('a[href="/privacy"], a[href="/terms"], a[href="/contributor-agreement"]'),
  ).toHaveCount(0);
});

test('sign-up has no policy links while the drafts are unpublished', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/register');
  await expect(page.locator('form')).toBeVisible();
  await expect(page.getByTestId('signup-policy-links')).toHaveCount(0);
});
