import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// The stage banner is BACKUP-only. A production-id build (the default for CI and production) must
// never render it, and must not prefix the tab title.
test('production-id build renders no stage banner and no [STAGE] title prefix', async ({
  page,
}) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('stage-banner')).toHaveCount(0);
  await expect(page).not.toHaveTitle(/\[STAGE\]/);
});
