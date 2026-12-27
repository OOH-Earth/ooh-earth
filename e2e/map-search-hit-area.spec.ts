import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// The visible search field is ~42px tall but the input inside is a 20px text line. Taps on the
// padding or the magnifier icon used to land on a plain <div> and did nothing.
test('map search: a tap on the field padding or icon focuses the input', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {}, locationPhotos: [] });
  await page.goto('/map');
  const input = page.getByRole('textbox', { name: 'Search map' }).first();
  await expect(input).toBeVisible({ timeout: 20_000 });
  // The input's direct wrapper: a plain div before the fix, a label after it.
  const field = input.locator('xpath=..');
  const box = await field.boundingBox();
  const inBox = await input.boundingBox();
  expect(box && inBox).toBeTruthy();
  // The padding strip above the input (inside the field, outside the 20px input).
  expect(inBox!.y - box!.y).toBeGreaterThan(4);
  for (const pos of [
    { x: box!.width / 2, y: 3 }, // top padding
    { x: box!.width / 2, y: box!.height - 3 }, // bottom padding
    { x: 8, y: box!.height / 2 }, // left padding / icon edge
  ]) {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await field.click({ position: pos });
    await expect(input).toBeFocused();
  }
});
