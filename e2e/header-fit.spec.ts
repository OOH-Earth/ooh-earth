import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Between 768px and about 904px the header row pushed Menu and Command off screen.
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [640, 800],
  [768, 1024],
  [844, 390],
  [900, 700],
  [1023, 700],
  [1024, 700],
  [1366, 768],
]) {
  test(`every header control is on screen and clickable at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await mockBase44(page, { user: null, locations: {} });
    await page.goto('/about');
    const menu = page.getByRole('button', { name: 'Open menu' });
    await expect(menu).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelector('header > div')!.querySelectorAll('button, a')]
            .filter((el) => el.getBoundingClientRect().width > 0)
            .filter((el) => {
              const b = el.getBoundingClientRect();
              const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
              return b.left < 0 || b.right > innerWidth + 0.5 || !hit || !el.contains(hit);
            })
            .map((el) => el.getAttribute('aria-label') || el.textContent!.trim()),
        ),
      )
      .toEqual([]);
  });
}

test('at 768px every control stays, with names, even at a larger text size', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  const header = page.locator('header');
  for (const name of [
    'Open dashboard',
    'Field map',
    'Start walkthrough',
    'Member profile',
    'OOH·TV channel',
    'Open menu',
    'Command',
  ])
    await expect(header.locator(`[aria-label="${name}"]`)).toBeVisible({ timeout: 30_000 });
  await expect(header.getByRole('button', { name: 'Command' })).toBeVisible({ timeout: 30_000 });
  // Production's header is ~97px tall at this width; wrapping to a second row must not return.
  const headerHeight = await header.evaluate((el) => el.getBoundingClientRect().height);
  expect(headerHeight).toBeLessThanOrEqual(100);
  await page.addStyleTag({ content: 'html { font-size: 20px !important; }' });
  await expect(header.getByRole('button', { name: 'Command' })).toBeInViewport({ ratio: 1 });
  await expect(header.getByRole('button', { name: 'Open menu' })).toBeInViewport({ ratio: 1 });
});
