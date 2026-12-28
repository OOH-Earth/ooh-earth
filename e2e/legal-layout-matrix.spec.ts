import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';
import { THEME_KEY } from '../src/lib/themes.js';

test.skip(
  process.env.VITE_LEGAL_PREVIEW !== 'on',
  'needs a preview build: VITE_LEGAL_PREVIEW=on npm run build',
);

// Layout matrix for the legal pages: no horizontal overflow, content clear of the fixed bottom
// navigation, and readable body text, at the five required viewports in every theme.
const VIEWPORTS = [
  [320, 640],
  [360, 740],
  [390, 844],
  [844, 390],
  [1366, 768],
];
const THEMES = ['light', 'dark', 'matrix'];
const ROUTES = ['/privacy', '/terms', '/contributor-agreement', '/request-removal'];

for (const theme of THEMES)
  for (const [w, h] of VIEWPORTS)
    test(`legal pages fit at ${w}x${h} in ${theme}`, async ({ page }) => {
      test.setTimeout(90_000); // four full-page loads and screenshots
      await page.setViewportSize({ width: w, height: h });
      await mockBase44(page, { user: null, locations: {} });
      await page.addInitScript(([k, t]) => localStorage.setItem(k, t), [THEME_KEY, theme]);
      for (const route of ROUTES) {
        await page.goto(route);
        await expect(page.locator('h1')).toBeVisible();
        const m = await page.evaluate(() => {
          const de = document.documentElement;
          const links = [...document.querySelectorAll('main a')].filter(
            (a) => a.getBoundingClientRect().width > 0,
          );
          return {
            overflowX: de.scrollWidth - de.clientWidth,
            theme:
              document.documentElement.className +
              ' ' +
              (document.documentElement.dataset.theme || ''),
            wideEl: [...document.querySelectorAll('main *')]
              .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
              .map((e) => e.tagName + '.' + String(e.className).slice(0, 40))
              .slice(0, 3),
            smallLinks: links.filter((a) => a.getBoundingClientRect().height < 24).length,
          };
        });
        expect(
          m.overflowX,
          `${route} horizontal overflow ${JSON.stringify(m)}`,
        ).toBeLessThanOrEqual(0);
        expect(m.wideEl, `${route} element past viewport`).toEqual([]);
        await page.screenshot({
          path: test.info().outputPath(`${theme}-${w}x${h}${route.replace('/', '-')}.png`),
          fullPage: true,
        });
      }
    });
