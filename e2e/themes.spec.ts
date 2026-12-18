import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockBase44 } from './fixtures/mockBase44';
import { resolveTheme } from '../src/lib/themes';

const classes = (theme: string) => (theme === 'dark' ? [] : [theme]);

for (const [stored, expected] of [
  [null, 'light'],
  ['light', 'light'],
  ['offwhite', 'light'],
  ['dark', 'dark'],
  ['beta', 'dark'],
  ['crafty', 'dark'],
  ['guild', 'dark'],
  ['matrix', 'matrix'],
  ['nonsense', 'light'],
  ['constructor', 'light'],
  ['__proto__', 'light'],
] as const) {
  test(`saved "${stored}" opens as ${expected}, from the first paint`, async ({ page }) => {
    expect(resolveTheme(stored)).toBe(expected);
    await mockBase44(page, { user: null });
    await page.addInitScript((value) => {
      if (value) localStorage.setItem('ooh-theme', value);
      // Record the classes before any app script runs.
      document.addEventListener('readystatechange', () => {
        (window as any).firstClass ??= document.documentElement.className;
      });
    }, stored);
    await page.goto('/contact');
    await expect(
      page.getByRole('button', { name: new RegExp(`Theme: ${expected}`, 'i') }),
    ).toBeVisible();
    const first = await page.evaluate(() => (window as any).firstClass as string);
    const now = await page.evaluate(() => document.documentElement.className);
    for (const value of [first, now]) {
      expect(value.split(' ').filter((c) => ['light', 'matrix'].includes(c))).toEqual(
        classes(expected),
      );
    }
    // The stored preference is left as it was.
    expect(await page.evaluate(() => localStorage.getItem('ooh-theme'))).toBe(stored);
  });
}

test('offers exactly three themes, marks the selected one and keeps it on reload', async ({
  page,
}) => {
  await mockBase44(page, { user: null });
  await page.goto('/contact');
  await page.getByRole('button', { name: /^Theme:/ }).click();
  const items = page.getByRole('menuitemradio');
  await expect(items).toHaveText(['Light', 'Dark', 'Matrix']);
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeChecked();
  await page.getByRole('menuitemradio', { name: 'Matrix' }).click();
  await expect(page.locator('html')).toHaveClass(/matrix/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Theme: Matrix' })).toBeVisible();
});

for (const theme of ['light', 'dark', 'matrix']) {
  for (const path of [
    '/',
    '/about',
    '/contact',
    '/report',
    '/scan',
    '/login',
    '/support',
    '/map',
  ]) {
    test(`${theme}: ${path} has no serious contrast violations`, async ({ page }) => {
      await mockBase44(page, { user: null });
      await page.addInitScript((value) => localStorage.setItem('ooh-theme', value), theme);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await page.waitForTimeout(2500);
      const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      const nodes = violations.flatMap((v) =>
        v.nodes.map((n) => `${n.target.join(' ')} :: ${n.any[0]?.message.slice(0, 90)}`),
      );
      expect(nodes).toEqual([]);
    });
  }
}

// States, not just resting pages: error text, the selected menu item, keyboard focus.
for (const theme of ['light', 'dark', 'matrix']) {
  test(`${theme}: error, selected and focus states keep contrast and a visible ring`, async ({
    page,
  }) => {
    await mockBase44(page, { user: null });
    await page.addInitScript((value) => localStorage.setItem('ooh-theme', value), theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route(/\/auth\/login/, (route) =>
      route.fulfill({ status: 400, json: { message: 'Invalid email or password' } }),
    );
    await page.goto('/login');
    await page.waitForTimeout(1500);
    // Error state: a failed sign-in shows the error banner (the mock backend rejects it).
    await page.locator('#email').fill('nobody@example.com');
    await page.locator('#password').fill('wrong-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.locator('.border-flare\\/40')).toBeVisible();
    const errored = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(errored.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))).toEqual([]);
    await page.goto('/contact');
    await page.waitForTimeout(1500);
    // Selected state: the open theme menu with its checked item.
    await page.getByRole('button', { name: /^Theme:/ }).click();
    await expect(page.getByRole('menuitemradio', { checked: true })).toHaveCount(1);
    const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(
      violations.flatMap((v) =>
        v.nodes.map((n) => `${n.target.join(' ')} :: ${n.any[0]?.message.slice(0, 90)}`),
      ),
    ).toEqual([]);
    await page.keyboard.press('Escape');
    // Focus: tab to a control and require a visible outline or ring.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const cs = getComputedStyle(el);
      return {
        tag: el.tagName,
        outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0,
        shadow: cs.boxShadow !== 'none',
      };
    });
    expect(ring.outline || ring.shadow, JSON.stringify(ring)).toBe(true);
  });
}
