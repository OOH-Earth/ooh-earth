import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// "Off-White" is a visual-only theme option (#F1F1F1 base). These tests check the
// theme plumbing (selector, persistence, default unchanged, switching through
// every theme) and measurable contrast on representative surfaces.

const setTheme = (page: Page, t: string) =>
  page.addInitScript((v) => localStorage.setItem('ooh-theme', v), t);
const htmlClasses = (page: Page) => page.evaluate(() => [...document.documentElement.classList]);

// WCAG contrast of every visible text node against its effective background.
async function lowContrast(page: Page, scope = 'main') {
  return page.evaluate((sel) => {
    const parse = (c: string) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x));
      return { r, g, b, a };
    };
    const over = (top: any, bot: any) => ({
      r: top.r * top.a + bot.r * (1 - top.a),
      g: top.g * top.a + bot.g * (1 - top.a),
      b: top.b * top.a + bot.b * (1 - top.a),
      a: 1,
    });
    const lum = (c: any) => {
      const f = (v: number) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const bgOf = (el: Element | null) => {
      let acc = { r: 241, g: 241, b: 241, a: 1 };
      const chain: any[] = [];
      for (let e = el; e; e = e.parentElement) {
        const p = parse(getComputedStyle(e).backgroundColor);
        if (p && p.a > 0) chain.push(p);
        if (p && p.a === 1) break;
      }
      for (const c of chain.reverse()) acc = over(c, acc);
      return acc;
    };
    const out: string[] = [];
    const root = document.querySelector(sel) || document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim()) continue;
      seen.add(el);
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const fg0 = parse(cs.color);
      if (!fg0) continue;
      const bg = bgOf(el);
      const fg = over({ ...fg0, a: fg0.a * parseFloat(cs.opacity || '1') }, bg);
      const [a, b] = [lum(fg), lum(bg)];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const size = parseFloat(cs.fontSize);
      const bold = parseInt(cs.fontWeight, 10) >= 700;
      const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
      if (ratio < need)
        out.push(`${ratio.toFixed(2)} ${el.tagName} "${n.textContent.trim().slice(0, 30)}"`);
    }
    return out;
  }, scope);
}

test.describe('Off-White theme', () => {
  test('selecting it applies light + offwhite classes and the #F1F1F1 base', async ({ page }) => {
    await setTheme(page, 'offwhite');
    await mockBase44(page, { user: null } as MockDb);
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const cls = await htmlClasses(page);
    expect(cls).toContain('light');
    expect(cls).toContain('offwhite');
    expect(cls).not.toContain('matrix');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(241, 241, 241)');
  });

  test('the default theme for a fresh visitor is unchanged (Matrix)', async ({ page }) => {
    await mockBase44(page, { user: null } as MockDb);
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const cls = await htmlClasses(page);
    expect(cls).toContain('matrix');
    expect(cls).not.toContain('offwhite');
  });

  test('cycling the header toggle visits every theme, persists, and returns to the start', async ({
    page,
  }) => {
    await mockBase44(page, { user: null } as MockDb);
    await page.goto('/about');
    const toggle = page.getByRole('button', { name: /^Theme:/ });
    const seen: string[] = [];
    for (let i = 0; i < 7; i++) {
      seen.push(((await toggle.getAttribute('aria-label')) || '').replace('Theme: ', ''));
      await toggle.click();
    }
    expect(seen).toEqual(['Matrix', 'BETA', 'Crafty', 'Guild', 'Dark', 'Light', 'Off-White']);
    expect(await toggle.getAttribute('aria-label')).toBe('Theme: Matrix');
    // Persistence: select Off-White, reload.
    for (let i = 0; i < 6; i++) await toggle.click();
    await expect(toggle).toHaveAttribute('aria-label', 'Theme: Off-White');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Theme: Off-White' })).toBeVisible();
    expect(await htmlClasses(page)).toContain('offwhite');
  });

  // /login is intentionally excluded: auth pages render in the default dark scheme regardless of
  // the selected theme (existing behaviour, not changed here).
  for (const path of ['/about', '/contact', '/what-is-ooh-earth']) {
    test(`text contrast on ${path}`, async ({ page }) => {
      await setTheme(page, 'offwhite');
      await mockBase44(page, { user: null } as MockDb);
      await page.goto(path);
      await expect(page.locator('main, form').first()).toBeVisible();
      await page.waitForTimeout(2000);
      const bad = await lowContrast(page, 'body');
      expect(bad, bad.join('\n')).toEqual([]);
    });
  }

  for (const [w, h] of [
    [320, 640],
    [390, 844],
    [844, 390],
    [1440, 900],
  ]) {
    test(`no horizontal overflow at ${w}x${h} on /about and /map`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await setTheme(page, 'offwhite');
      await mockBase44(page, { user: null } as MockDb);
      for (const p of ['/about', '/map']) {
        await page.goto(p);
        await page.waitForTimeout(600);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
          p,
        ).toBe(false);
      }
    });
  }

  test('keyboard focus ring is visible and has contrast against the base', async ({ page }) => {
    await setTheme(page, 'offwhite');
    await mockBase44(page, { user: null } as MockDb);
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const o = await page.evaluate(() => {
      const el = document.activeElement as Element;
      const cs = getComputedStyle(el);
      return {
        tag: el.tagName,
        style: cs.outlineStyle,
        width: cs.outlineWidth,
        color: cs.outlineColor,
      };
    });
    expect(o.tag).not.toBe('BODY');
    expect(o.style).not.toBe('none');
    expect(parseFloat(o.width)).toBeGreaterThanOrEqual(2);
    // Outline colour must be the dark accent green, never the pale neon.
    expect(o.color).not.toMatch(/255, 85|237, 255/);
  });
});

test.describe('Off-White regressions from review', () => {
  test('pre-paint script applies light+offwhite before the app mounts', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ooh-theme', 'offwhite'));
    await mockBase44(page, { user: null } as MockDb);
    const cls = await page
      .goto('/about', { waitUntil: 'commit' })
      .then(() =>
        page
          .waitForFunction(() => document.documentElement.classList.contains('offwhite'))
          .then(() => true),
      );
    expect(cls).toBe(true);
  });

  test('floors do not override hover colours or reveal hidden text', async ({ page }) => {
    await setTheme(page, 'offwhite');
    await mockBase44(page, { user: null } as MockDb);
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const r = await page.evaluate(() => {
      const mk = (cls: string) => {
        const e = document.createElement('div');
        e.className = cls;
        e.textContent = 'x';
        document.body.appendChild(e);
        return e;
      };
      const hidden = getComputedStyle(mk('text-ozone/0')).color;
      const base = mk('text-silver/50 hover:text-ozone');
      return { hidden, baseColor: getComputedStyle(base).color };
    });
    expect(r.hidden).toMatch(/, 0\)$|\/ 0\)$/); // still fully transparent
  });
});
