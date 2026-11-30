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

test('at 768px the menu offers what left the header row', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  // The menu has no tour at this width, so it stays in the row.
  await expect(page.getByRole('button', { name: 'Start walkthrough' })).toBeVisible({
    timeout: 30_000,
  });
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  // One section is open at a time: visit each and note what it offers.
  const wanted = ['/map', '/operative', '/channel', '/dashboard'];
  const found = new Set<string>();
  const collect = async () => {
    for (const href of wanted)
      if (await page.locator(`a[href="${href}"]`).filter({ visible: true }).count())
        found.add(href);
  };
  await expect(page.locator('button[aria-controls^="navgroup-desktop-"]').first()).toBeVisible();
  await collect();
  for (const toggle of await page.locator('button[aria-controls^="navgroup-desktop-"]').all()) {
    if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
    await page.waitForTimeout(400);
    await collect();
  }
  expect([...found].sort()).toEqual([...wanted].sort());
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
