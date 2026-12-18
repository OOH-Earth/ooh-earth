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
  await expect
    .poll(() => header.evaluate((el) => el.getBoundingClientRect().height))
    .toBeLessThanOrEqual(100);
  await page.addStyleTag({ content: 'html { font-size: 20px !important; }' });
  await expect(header.getByRole('button', { name: 'Command' })).toBeInViewport({ ratio: 1 });
  await expect(header.getByRole('button', { name: 'Open menu' })).toBeInViewport({ ratio: 1 });
});

// With enlarged text the header wraps to two rows; page tops must still start below it.
for (const route of ['/', '/about']) {
  test(`at 768px with larger text the header does not cover the top of ${route}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await mockBase44(page, { user: null, locations: {} });
    await page.goto(route);
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible({ timeout: 30_000 });
    await page.addStyleTag({ content: 'html { font-size: 20px !important; }' });
    await expect
      .poll(() =>
        page.evaluate(() => {
          window.scrollTo(0, 0);
          const headerBottom = document.querySelector('header')!.getBoundingClientRect().bottom;
          return [...document.querySelectorAll('main h1, main p, main span')]
            .filter((el) => !el.closest('header') && el.textContent!.trim().length > 2)
            .filter((el) => {
              const b = el.getBoundingClientRect();
              if (b.width < 4 || b.height < 4) return false;
              for (let p: Element | null = el; p; p = p.parentElement)
                if (getComputedStyle(p).position === 'fixed') return false;
              return b.top < headerBottom - 1 && b.bottom > 2;
            })
            .map((el) => el.textContent!.trim().slice(0, 30));
        }),
      )
      .toEqual([]);
  });
}

// Regression: at phone widths the flex row shrank controls to 13-33px wide (Play 13px, Account 26px
// with a blank icon). No header control may be narrower than 32px or shorter than 32px, in any theme,
// and text size + radio must stay reachable from the phone menu.
for (const theme of ['light', 'dark', 'matrix']) {
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [844, 390],
    [1366, 768],
  ]) {
    test(`header controls keep a usable size: ${theme} ${width}x${height}`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('ooh-theme', t), theme);
      await page.setViewportSize({ width, height });
      await mockBase44(page, { user: null, locations: {} });
      await page.goto('/about');
      await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible({
        timeout: 30_000,
      });
      const small = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            'header > div:first-child a, header > div:first-child button',
          ),
        ]
          .map((el) => ({ el, b: el.getBoundingClientRect() }))
          .filter(({ b }) => b.width > 0 && b.height > 0 && (b.width < 32 || b.height < 32))
          .map(
            ({ el, b }) =>
              `${el.getAttribute('aria-label') || el.textContent} ${Math.round(b.width)}x${Math.round(b.height)}`,
          ),
      );
      expect(small).toEqual([]);
    });
  }
}

test('on phones text size and radio are reachable from the menu', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  await expect(
    page.locator('header').getByRole('button', { name: 'Adjust text size' }),
  ).toBeHidden();
  await page.getByRole('button', { name: 'Open menu' }).click();
  const tools = page.getByTestId('menu-display-audio');
  await expect(tools.getByRole('group', { name: 'Text size' })).toBeVisible();
  await tools.getByRole('button', { name: 'Text size Large' }).click();
  await expect(tools.getByRole('button', { name: 'Text size Large' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(tools.getByRole('button', { name: 'Open radio' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
});
