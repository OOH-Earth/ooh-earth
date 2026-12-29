import { test, expect, type Page } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Text that sits on photographs or floats over scrolling content cannot rely on the page
// background. These checks use the WORST-CASE backdrop (pure white and pure black behind the
// element's own translucent surface) so they hold whatever the photo or content is.

const photo =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="160" height="90"%3E%3Crect width="160" height="90" fill="%23ededed"/%3E%3C/svg%3E';
const locations = {
  a: {
    id: 'a',
    title: 'North wall',
    type: 'digital',
    address: 'Synthetic Avenue',
    image_url: photo,
    created_date: '2026-09-01T10:00:00.000Z',
  },
  b: {
    id: 'b',
    title: 'East panel',
    type: 'transit',
    address: 'Synthetic Station',
    image_url: photo,
    created_date: '2026-08-31T10:00:00.000Z',
  },
};

const THEMES = ['dark', 'light', 'matrix'] as const;

async function worstCaseContrast(page: Page, selector: string) {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const parse = (c: string) => {
        const m = c.match(/rgba?\(([^)]+)\)/)!;
        const p = m[1]
          .split(/[ ,/]+/)
          .filter(Boolean)
          .map(Number);
        return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
      };
      const lin = (v: number) =>
        (v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      const lum = (c: { r: number; g: number; b: number }) =>
        0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
      const mix = (f: any, b: any) => ({
        r: f.r * f.a + b.r * (1 - f.a),
        g: f.g * f.a + b.g * (1 - f.a),
        b: f.b * f.a + b.b * (1 - f.a),
      });
      const cs = getComputedStyle(el);
      const surface = parse(cs.backgroundColor);
      const fgRaw = parse(cs.color);
      let worst = Infinity;
      for (const base of [
        { r: 255, g: 255, b: 255 },
        { r: 0, g: 0, b: 0 },
      ]) {
        const bg = mix(surface, base);
        const fg = mix(fgRaw, bg);
        const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
        worst = Math.min(worst, (hi + 0.05) / (lo + 0.05));
      }
      return { ratio: worst, size: parseFloat(cs.fontSize), surfaceAlpha: surface.a };
    });
}

// The home page loads a 3D globe, which is slow on a busy or software-rendered runner.
test.describe.configure({ timeout: 90_000 });

for (const theme of THEMES) {
  test.describe(`photo chips and floating labels · ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('ooh-theme', t), theme);
      await page.setViewportSize({ width: 1280, height: 800 });
      await mockBase44(page, { locations, user: null });
      await page.goto('/');
      await expect(page.getByTestId('field-log-card').first()).toBeAttached({ timeout: 30_000 });
    });

    test('field-log type chip is at least 12px and has readable worst-case contrast', async ({
      page,
    }) => {
      const chip = '[data-testid="field-log-card"] span.font-mono';
      const m = await worstCaseContrast(page, chip);
      expect.soft(m.size).toBeGreaterThanOrEqual(12);
      expect.soft(m.surfaceAlpha).toBeGreaterThan(0.8);
      expect.soft(m.ratio).toBeGreaterThanOrEqual(4.5);
    });

    test('field-log title and address stay readable over any photo', async ({ page }) => {
      const caption = await page
        .getByTestId('field-log-card')
        .first()
        .evaluate((card) => {
          const parse = (c: string) => {
            const p = c
              .match(/rgba?\(([^)]+)\)/)![1]
              .split(/[ ,/]+/)
              .filter(Boolean)
              .map(Number);
            return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
          };
          const lin = (v: number) =>
            (v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
          const lum = (c: any) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
          const mix = (f: any, b: any) => ({
            r: f.r * f.a + b.r * (1 - f.a),
            g: f.g * f.a + b.g * (1 - f.a),
            b: f.b * f.a + b.b * (1 - f.a),
          });
          const link = card.querySelector('[data-testid="field-log-map-link"]')!;
          const box = link.parentElement!;
          const surface = parse(getComputedStyle(box).backgroundColor);
          return [...box.children].map((el) => {
            let worst = Infinity;
            for (const v of [255, 0]) {
              const bg = mix(surface, { r: v, g: v, b: v });
              const [hi, lo] = [lum(mix(parse(getComputedStyle(el).color), bg)), lum(bg)].sort(
                (a, b) => b - a,
              );
              worst = Math.min(worst, (hi + 0.05) / (lo + 0.05));
            }
            return { text: el.textContent?.trim(), worst };
          });
        });
      expect(caption.length).toBeGreaterThanOrEqual(3);
      for (const line of caption) expect.soft(line.worst, line.text).toBeGreaterThanOrEqual(4.5);
    });

    test('field-log map link and address are at least 12px, link 24px tall', async ({ page }) => {
      const sizes = await page
        .getByTestId('field-log-card')
        .first()
        .evaluate((card) =>
          [...card.querySelectorAll('.font-mono')].map((e) =>
            parseFloat(getComputedStyle(e).fontSize),
          ),
        );
      expect(sizes.length).toBeGreaterThan(1);
      for (const s of sizes) expect.soft(s).toBeGreaterThanOrEqual(12);
      const link = page.getByTestId('field-log-map-link').first();
      expect
        .soft(await link.evaluate((e) => (e as HTMLElement).offsetHeight))
        .toBeGreaterThanOrEqual(24);
    });
  });
}
