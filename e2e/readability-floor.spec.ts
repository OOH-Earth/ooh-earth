import { test, expect, type Page } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Guards the readability floor on the report form: field and label sizes, a visible field edge and
// reflow. Values are read from the rendered page, in each theme.
const THEMES = ['light', 'dark', 'matrix'] as const;

async function openReport(page: Page, theme: string) {
  await mockBase44(page, { user: null, locations: {} });
  await page.addInitScript((t) => localStorage.setItem('ooh-theme', t), theme);
  await page.goto('/report');
  await expect(page.getByPlaceholder('Street, district, city')).toBeVisible();
}

for (const theme of THEMES) {
  test(`${theme}: report form text and fields are readable at 320px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openReport(page, theme);
    const result = await page.evaluate(() => {
      const rgb = (c: string) =>
        c
          .match(/[\d.]+/g)!
          .slice(0, 3)
          .map(Number);
      const lum = (c: number[]) => {
        const [r, g, b] = c.map((v) => {
          const x = v / 255;
          return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const small = [...document.querySelectorAll<HTMLElement>('main *')].filter(
        (el) =>
          el.getClientRects().length > 0 &&
          !el.closest('svg, .leaflet-container, [aria-hidden="true"], .sr-only') &&
          [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim().length > 1) &&
          parseFloat(getComputedStyle(el).fontSize) < 12,
      );
      const field = document.querySelector<HTMLElement>('input[placeholder^="Street"]')!;
      const style = getComputedStyle(field);
      const page = rgb(getComputedStyle(document.body).backgroundColor);
      const [a, b] = [lum(rgb(style.borderTopColor)), lum(page)].sort((x, y) => y - x);
      // A field with its own small text class must still reach 16px.
      const fields = [
        ...document.querySelectorAll<HTMLElement>('main input, main textarea'),
      ].filter(
        (el) => el.getClientRects().length > 0 && !el.matches('[type="file"], [type="checkbox"]'),
      );
      return {
        smallestFieldPx: Math.min(...fields.map((el) => parseFloat(getComputedStyle(el).fontSize))),
        small: small.map((el) => el.textContent!.trim().slice(0, 30)),
        edge: (a + 0.05) / (b + 0.05),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(result.small).toEqual([]);
    expect(result.smallestFieldPx).toBeGreaterThanOrEqual(16);
    expect(result.edge).toBeGreaterThanOrEqual(3);
    expect(result.overflow).toBeLessThanOrEqual(0);
  });
}
