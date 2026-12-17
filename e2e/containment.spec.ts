import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Public-presentation containment (src/lib/publicPresentation.js).
for (const path of [
  '/zora',
  '/ZORA',
  '/capital/impact-grants',
  '/investor-access',
  '/store/x',
  '/trash',
  '/card',
]) {
  test(`${path} shows the unavailable notice and is not indexed`, async ({ page }) => {
    await mockBase44(page, { user: null });
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'This page is unavailable' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });
}

for (const path of ['/campaign', '/support', '/plans']) {
  test(`${path} offers no payment or withdrawn links`, async ({ page }) => {
    await mockBase44(page, { user: null });
    await page.goto(path);
    await expect(page.getByText('Donations are paused').first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: /donate now|support as|log in to support/i }),
    ).toHaveCount(0);
    await expect(
      page.locator(
        'a[href*="pump.fun"], a[href*="zora.co"], a[href*="donorbox"], a[href*="framer.wiki"]',
      ),
    ).toHaveCount(0);
  });
}
