import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Regression: "Start tour" on a page that registers no tour steps used to throw
// (Cannot read properties of undefined (reading 'title')) and blank the whole app.
test('Start tour on a page with no tour does not crash the app', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-chromium', 'Start tour lives in the phone launcher');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open menu' }).click();
  const dialog = page.locator('[role="dialog"][aria-label="Navigation menu"]:visible');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Start tour' }).click();
  await page.waitForTimeout(800);
  expect(errors, errors.join('\n')).toEqual([]);
  // the app is still rendered (it used to unmount to an empty body)
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
});
