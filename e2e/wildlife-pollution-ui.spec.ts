import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { mockBase44 } from './fixtures/mockBase44';

// Regressions for the measured Wildlife / Pollution sandbox UI defects (F1-F5). Like the other
// sandbox specs these need a build with VITE_SANDBOX_WILDLIFE_POLLUTION=on and SANDBOX_E2E=1.
// Every assertion is a measurement (rects, hit targets, computed colours), never a screenshot.
const SANDBOX = process.env.SANDBOX_E2E === '1';
test.describe.configure({ timeout: 120_000 });
test.skip(!SANDBOX, 'needs a build with VITE_SANDBOX_WILDLIFE_POLLUTION=on and SANDBOX_E2E=1');

const IMG1 = fileURLToPath(new URL('./fixtures/test-image.png', import.meta.url));
const USER = { id: 'scout-wp', email: 'wp@oohearth.test', role: 'user', access: 'member' };
const ROUTES = ['/wildlife', '/pollution'] as const;
const THEMES = ['light', 'dark', 'matrix'] as const;
type Mode = 'split' | 'map' | 'list';

async function setup(
  page: Page,
  { theme = 'dark', mode = 'list', user = null as null | typeof USER } = {},
) {
  await mockBase44(page, { user, locations: {} });
  await page.emulateMedia({ reducedMotion: 'reduce' }); // settled colours: no theme transitions
  await page.addInitScript(
    ([t, m]) => {
      localStorage.setItem('ooh-theme', t);
      localStorage.setItem('ooh-portal-mode', JSON.stringify(m));
    },
    [theme, mode],
  );
}
const go = (page: Page, route: string, signedIn = false) =>
  page.goto(signedIn ? `${route}?access_token=mock-member-token` : route);
const dlg = (page: Page) => page.getByTestId('observation-capture');
const nextBtn = (page: Page) => dlg(page).getByRole('button', { name: 'Next', exact: true });

// The globe HUD (Air Commons, ticker) mounts only after the globe is ready, which is later than
// the zoom controls. Asserting on it before then would pass vacuously, so every HUD check waits
// for the Air Commons panel or its toggle to be in the DOM first.
const AIR_PANEL = '[data-tour="hud-pm25"]';
async function stubAirData(page: Page) {
  let n = 0;
  const bands = [8, 25, 45, 90]; // GOOD, MODERATE, UNHEALTHY, HAZARD
  await page.route('https://air-quality-api.open-meteo.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ current: { pm2_5: bands[n++ % bands.length] } }),
    }),
  );
}
async function hudMounted(page: Page) {
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(`${AIR_PANEL}, button:text-is("AIR")`)).not.toHaveCount(0, {
    timeout: 60_000,
  });
}
// Opens Air Commons when it is collapsed. False when the HUD's own guard hides it (box too short).
async function expandAir(page: Page) {
  const panel = page.locator(AIR_PANEL);
  if (await panel.isVisible()) return true;
  const air = page.getByRole('button', { name: 'AIR', exact: true });
  if (!(await air.count())) return false;
  await air.click();
  await expect(panel).toBeVisible();
  return true;
}

// ---------------------------------------------------------------------------------------------
// F4. The simulation notice must be visible in every layout mode and viewport, not only List.
// ---------------------------------------------------------------------------------------------
for (const route of ROUTES) {
  for (const [vw, vh, label] of [
    [1440, 900, 'desktop'],
    [390, 844, 'phone'],
  ] as const) {
    for (const mode of ['split', 'map', 'list'] as Mode[]) {
      test(`F4 ${route} ${label} ${mode}: simulation banner is visible in the viewport`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: vw, height: vh });
        await setup(page, { mode });
        await go(page, route);
        const banner = page.getByTestId('sandbox-banner');
        await expect(banner).toBeVisible();
        await expect(banner).toContainText(/simulated/i);
        await expect(banner).toContainText(/nothing is uploaded or sent/i);
        const box = (await banner.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(vh);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(vw + 1);
      });
    }
  }
}

test('F4 capture dialog is labelled simulated in every state (sign-in, steps, saved)', async ({
  page,
}) => {
  // signed out
  await setup(page, { user: null });
  await go(page, '/pollution');
  await page.getByTestId('list-add').click();
  await expect(dlg(page).getByTestId('signin-required')).toBeVisible();
  await expect(dlg(page).getByTestId('capture-simulated')).toBeVisible();

  // signed in: step 1 .. review .. saved
  const p2 = await page.context().newPage();
  await setup(p2, { user: USER });
  await go(p2, '/pollution', true);
  await p2.getByTestId('list-add').click();
  await expect(dlg(p2).getByTestId('capture-simulated')).toBeVisible(); // notice step
  await nextBtn(p2).click();
  await dlg(p2).getByTestId('photo-input').setInputFiles([IMG1]);
  await expect(dlg(p2).getByText(/1 ready/)).toBeVisible({ timeout: 30_000 });
  await expect(dlg(p2).getByTestId('capture-simulated')).toBeVisible(); // photos step
  await nextBtn(p2).click();
  await dlg(p2).getByLabel('Latitude').fill('51.50735');
  await dlg(p2).getByLabel('Longitude').fill('-0.12776');
  await expect(dlg(p2).getByTestId('capture-simulated')).toBeVisible(); // where step
  await nextBtn(p2).click();
  await dlg(p2).getByLabel('Category').selectOption({ index: 1 });
  await expect(dlg(p2).getByTestId('capture-simulated')).toBeVisible(); // details step
  await nextBtn(p2).click();
  await expect(dlg(p2).getByTestId('capture-simulated')).toBeVisible(); // review step
  // (the explicit-review checkbox only appears once an AI suggestion is used)
  await dlg(p2).getByRole('button', { name: 'Send for review' }).click();
  await expect(dlg(p2)).toContainText('Saved');
  await expect(dlg(p2).getByTestId('capture-simulated')).toBeVisible(); // saved state
});

// ---------------------------------------------------------------------------------------------
// F1. Text must clear the 18px STAGE edge tab (BACKUP builds) in the results sidebar.
// ---------------------------------------------------------------------------------------------
const STAGE_TAB_PX = 18;
for (const route of ROUTES) {
  test(`F1 ${route}: sidebar text starts to the right of the stage edge tab`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await setup(page, { mode: 'split' });
    await go(page, route);
    await expect(page.getByTestId('sandbox-info')).toBeVisible({ timeout: 30_000 });
    const minLeft = await page.evaluate(() => {
      const root = document
        .querySelector('[data-testid="sandbox-info"]')!
        .closest('.flex-col')!.parentElement!;
      let min = Infinity;
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        if (!n.textContent!.trim()) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const q of r.getClientRects()) if (q.width > 0) min = Math.min(min, q.left);
      }
      return min;
    });
    expect(minLeft, 'leftmost sidebar text x').toBeGreaterThanOrEqual(STAGE_TAB_PX + 2);
  });
}

// ---------------------------------------------------------------------------------------------
// F2 + F5. Globe controls never overlap the Air Commons panel at short laptop heights, and the
// platform promotional ticker is absent on these routes (but present elsewhere).
// ---------------------------------------------------------------------------------------------
const SHORT: [number, number][] = [
  [1523, 650],
  [1440, 700],
  [1366, 600],
  [1280, 560],
  [1904, 760],
];
const CONTROLS = ['Zoom in', 'Zoom out', 'Reset north', 'Auto-spin'];

async function controlsAndPanel(page: Page) {
  return page.evaluate((labels) => {
    const rect = (e: Element) => {
      const r = e.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
    };
    const panel = document.querySelector('[data-tour="hud-pm25"]');
    const pr = panel && panel.getBoundingClientRect().height > 0 ? rect(panel) : null;
    const buttons = labels.map((l) => {
      const el = document.querySelector(`button[aria-label="${l}"]`);
      if (!el) return { label: l, found: false } as const;
      const r = rect(el);
      const hit = document.elementFromPoint((r.l + r.r) / 2, (r.t + r.b) / 2);
      return {
        label: l,
        found: true,
        ...r,
        owned: !!hit && !!hit.closest(`button[aria-label="${l}"]`),
      } as const;
    });
    return {
      panel: pr,
      buttons,
      free: document.querySelector('[data-map-free]')?.getAttribute('data-map-free'),
    };
  }, CONTROLS);
}
const overlap = (a: any, b: any) =>
  Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0;

for (const route of ROUTES) {
  for (const [vw, vh] of SHORT) {
    test(`F2 ${route} ${vw}x${vh}: globe controls do not overlap the Air Commons panel`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vw, height: vh });
      await setup(page, { mode: 'split' });
      await stubAirData(page); // a full station list, as on the live site (an empty list is short)
      await go(page, route);
      await hudMounted(page);

      const expanded = await expandAir(page);
      let m = await controlsAndPanel(page);
      if (expanded) {
        // the reflow runs on a ResizeObserver + animation frame: wait for it, do not sleep
        await expect
          .poll(
            async () => {
              const q = await controlsAndPanel(page);
              return !!q.panel && q.buttons.every((b) => b.found && !overlap(q.panel, b));
            },
            { timeout: 15_000, message: 'controls must clear the Air Commons panel' },
          )
          .toBe(true);
        m = await controlsAndPanel(page);
        // the panel itself must stay inside the viewport (it used to run past a short map box)
        expect(m.panel!.b, 'panel bottom edge').toBeLessThanOrEqual(vh);
      } else {
        // On a box shorter than 20rem the HUD's own guard hides the panel and its toggle together.
        expect(m.panel, 'panel hidden together with its toggle').toBeNull();
      }
      for (const b of m.buttons) {
        expect(b.found, `${b.label} present`).toBe(true);
        if (m.panel)
          expect(overlap(m.panel, b), `${b.label} overlaps (free=${m.free})`).toBe(false);
        expect((b as any).owned, `${b.label} hit ownership`).toBe(true);
      }
    });
  }
}

for (const route of ROUTES) {
  test(`F2 ${route}: the live PM2.5 panel starts collapsed on the sandbox portals`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await setup(page, { mode: 'split' });
    await go(page, route);
    await hudMounted(page);
    await expect(page.locator(AIR_PANEL)).toBeHidden();
    await expect(page.getByRole('button', { name: 'AIR', exact: true })).toBeVisible();
  });
}

for (const route of ROUTES) {
  test(`F5 ${route}: no platform promotional / verified-count ticker`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await setup(page, { mode: 'split' });
    await go(page, route);
    await hudMounted(page);
    const text = (await page.locator('body').innerText()).toLowerCase();
    for (const s of [
      'founding backers',
      'verified records',
      'live platform',
      'field pulse',
      'early access',
    ]) {
      expect(text.includes(s), `"${s}" must not appear on ${route}`).toBe(false);
    }
  });
}

test('F5 guard: the ticker is unchanged on other portals (opt-out is scoped)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await setup(page, { mode: 'split' });
  await go(page, '/adbusting');
  await hudMounted(page);
  await expect
    .poll(async () => (await page.locator('body').innerText()).toLowerCase(), { timeout: 20_000 })
    .toMatch(/field pulse[\s\S]*live platform|live platform[\s\S]*field pulse/);
});

// ---------------------------------------------------------------------------------------------
// F3. Text contrast on the sandbox surfaces, per theme, from settled computed colours.
// ---------------------------------------------------------------------------------------------
async function contrastFailures(page: Page, scopeSelector: string) {
  return page.evaluate((scopeSel) => {
    const parse = (s: string) => {
      const m = s.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1]
        .split(/[,\s/]+/)
        .filter(Boolean)
        .map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] };
    };
    const lum = (c: any) => {
      const f = (v: number) =>
        (v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const over = (fg: any, bg: any) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    });
    const page0 = parse(getComputedStyle(document.body).backgroundColor) || {
      r: 255,
      g: 255,
      b: 255,
      a: 1,
    };
    const bgOf = (e: Element) => {
      const layers: any[] = [];
      let skip = false;
      for (let n: Element | null = e; n; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.backgroundImage !== 'none') skip = true;
        const c = parse(cs.backgroundColor);
        if (c && c.a > 0) {
          layers.push(c);
          if (c.a >= 1) break;
        }
      }
      let base: any = { ...page0, a: 1 };
      for (const l of layers.reverse()) base = over(l, base);
      return { base, skip };
    };
    const scope = document.querySelector(scopeSel);
    if (!scope) return { error: `scope ${scopeSel} not found`, fails: [], measured: 0 };
    const fails: string[] = [];
    let measured = 0;
    const tw = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const t = n.textContent!.trim();
      const e = n.parentElement;
      if (!t || !e || e.closest('header, nav, [data-testid="stage-banner"], canvas, svg')) continue;
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(e);
      const fg0 = parse(cs.color);
      if (!fg0) continue;
      let op = 1;
      for (let a: Element | null = e; a; a = a.parentElement)
        op *= parseFloat(getComputedStyle(a).opacity || '1');
      const { base, skip } = bgOf(e);
      if (skip) continue;
      const fg = over({ ...fg0, a: fg0.a * op }, base);
      const size = parseFloat(cs.fontSize);
      const large = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight) >= 700);
      const a = lum(fg),
        b = lum(base);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      measured++;
      if (ratio < (large ? 3 : 4.5))
        fails.push(`"${t.slice(0, 30)}" ${size}px ${ratio.toFixed(2)}:1`);
    }
    return { fails, measured };
  }, scopeSelector);
}

for (const theme of THEMES) {
  for (const route of ROUTES) {
    test(`F3 ${route} ${theme}: portal text meets WCAG AA contrast (list mode)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await setup(page, { theme, mode: 'list' });
      await go(page, route);
      await expect(page.getByTestId('sandbox-info')).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(500);
      const portal: any = await page.evaluate(() => {
        // measure from the portal root (the element holding the banner) so the title, tags and
        // list copy are all covered, minus the shared header/nav
        const el = document.querySelector('[data-testid="sandbox-info"]')!.closest('div.fixed')!;
        el.setAttribute('data-contrast-root', '1');
        return true;
      });
      expect(portal).toBe(true);
      const all: any = await contrastFailures(page, '[data-contrast-root="1"]');
      expect(all.error).toBeUndefined();
      expect(all.measured, 'measured text runs').toBeGreaterThan(8);
      expect(all.fails, `${theme} ${route}: ${all.fails.join(' | ')}`).toEqual([]);
    });
  }
}

test('F3 capture dialog text meets AA contrast in each theme', async ({ page }) => {
  for (const theme of THEMES) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setup(page, { theme, user: null });
    await go(page, '/wildlife');
    await page.getByTestId('list-add').click();
    await expect(dlg(page).getByTestId('signin-required')).toBeVisible();
    await page.evaluate(() =>
      document
        .querySelector('[data-testid="observation-capture"]')!
        .setAttribute('data-contrast-root', '1'),
    );
    const r: any = await contrastFailures(page, '[data-contrast-root="1"]');
    expect(r.measured).toBeGreaterThan(3);
    expect(r.fails, `${theme}: ${r.fails.join(' | ')}`).toEqual([]);
    await page.context().clearCookies();
  }
});

// The expanded Air Commons panel (opened by the contributor) shows one station per band; each
// band's label and value must stay readable in every theme (the neon greens/reds failed on Light).
for (const theme of THEMES) {
  test(`F3 Air Commons ${theme}: every PM2.5 band is readable when expanded`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await setup(page, { theme, mode: 'split' });
    await stubAirData(page);
    await go(page, '/wildlife');
    await hudMounted(page);
    expect(await expandAir(page)).toBe(true);
    const panel = page.locator(AIR_PANEL);
    for (const label of ['GOOD', 'MODERATE', 'UNHEALTHY', 'HAZARD'])
      await expect(panel.getByText(label, { exact: true }).first()).toBeVisible({
        timeout: 20_000,
      });
    await page.waitForTimeout(500);
    await panel.evaluate((e) => e.setAttribute('data-contrast-root', '1'));
    const r: any = await contrastFailures(page, '[data-contrast-root="1"]');
    expect(r.measured).toBeGreaterThan(8);
    expect(r.fails, `${theme}: ${r.fails.join(' | ')}`).toEqual([]);
  });
}
