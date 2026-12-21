import { test, expect, type Page } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Phone-menu focus management and touch-target regression.
// The menu is a modal dialog (role=dialog, aria-modal, focus trap, backdrop, Escape), so
// Tab and Shift+Tab are expected to wrap inside it and Escape must return focus to the opener.
// Real-keyboard behaviour on a physical device is NOT proven by these emulated tests.

// 44 CSS px with a 0.1px allowance for sub-pixel layout rounding (e.g. 43.99998).
const MIN = 43.9;
const THEMES = ['light', 'dark', 'matrix'] as const;
const dialogCss = '[role="dialog"][aria-label="Navigation menu"]';
const dialogSel = `${dialogCss}:visible`; // Playwright-only selector; use dialogCss inside page.evaluate

async function open(page: Page, theme: string, how: 'pointer' | 'keyboard' | 'unfocused-pointer') {
  await mockBase44(page, { user: null, locations: {} });
  await page.addInitScript((t) => localStorage.setItem('ooh-theme', t), theme);
  await page.goto('/about');
  const opener = page.getByRole('button', { name: 'Open menu' });
  await expect(opener).toBeVisible({ timeout: 20_000 });
  if (how === 'pointer') await opener.click();
  else if (how === 'keyboard') {
    await opener.focus();
    await page.keyboard.press('Enter');
  } else {
    // Some browsers (Safari) do not focus a button on click: the opener never holds focus.
    await opener.dispatchEvent('click');
  }
  const dialog = page.locator(dialogSel);
  await expect(dialog).toBeVisible();
  // focus moves in on the next frame
  await expect.poll(() => inDialog(page)).toBe(true);
  return { opener, dialog };
}

function inDialog(page: Page): Promise<boolean> {
  return page.evaluate((css) => {
    const d = [...document.querySelectorAll(css)].find((e) => e.getBoundingClientRect().width > 0);
    return !!d && d.contains(document.activeElement);
  }, dialogCss);
}

for (const theme of THEMES) {
  test.describe(`menu focus (${theme})`, () => {
    for (const how of ['pointer', 'keyboard', 'unfocused-pointer'] as const) {
      test(`${how} open: Tab and Shift+Tab stay inside, Escape returns focus to opener`, async ({
        page,
      }) => {
        const { opener } = await open(page, theme, how);
        // Mark every control a keyboard can reach (rendered, visible, not disabled) so each Tab
        // press can be matched to a specific one.
        const count = await page.evaluate((css) => {
          const d = [...document.querySelectorAll(css)].find(
            (e) => e.getBoundingClientRect().width > 0,
          )!;
          const els = [
            ...d.querySelectorAll(
              'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ].filter(
            (e) =>
              e.getBoundingClientRect().width > 0 &&
              (e as any).checkVisibility({ visibilityProperty: true }),
          );
          els.forEach((e, i) => e.setAttribute('data-tabidx', String(i)));
          return els.length;
        }, dialogCss);
        expect(count).toBeGreaterThan(5);
        const active = () =>
          page.evaluate(() => document.activeElement?.getAttribute('data-tabidx') ?? 'none');
        const forward: string[] = [];
        for (let i = 0; i < count + 2; i++) {
          await page.keyboard.press('Tab');
          expect(await inDialog(page), `Tab #${i + 1} left the dialog`).toBe(true);
          forward.push(await active());
        }
        // every marked control was reached, and focus wrapped (a control repeats)
        const reached = new Set(forward.filter((x) => x !== 'none'));
        expect(reached.size, `reached ${[...reached].join(',')} of ${count}`).toBe(count);
        expect(forward.length).toBeGreaterThan(reached.size);
        const backward: string[] = [];
        for (let i = 0; i < count + 2; i++) {
          await page.keyboard.press('Shift+Tab');
          expect(await inDialog(page), `Shift+Tab #${i + 1} left the dialog`).toBe(true);
          backward.push(await active());
        }
        expect(new Set(backward.filter((x) => x !== 'none')).size).toBe(count);
        await page.keyboard.press('Escape');
        await expect(page.locator(dialogSel)).toHaveCount(0);
        await expect(opener).toBeFocused();
      });
    }
  });
}

test('choosing a link closes the menu and navigates', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-chromium', 'phone launcher link list');
  const { dialog } = await open(page, 'light', 'pointer');
  // first link that is actually visible (links inside collapsed groups have no size)
  const link = dialog.locator('a[href^="/"]:not([href="/about"]):visible').first();
  const href = (await link.getAttribute('href'))!;
  await link.click();
  await expect(page.locator(dialogSel)).toHaveCount(0);
  await expect(page).toHaveURL((u) => u.pathname === href.split(/[?#]/)[0]);
});

test('Escape then an immediate reopen keeps focus inside the reopened dialog', async ({ page }) => {
  const { opener } = await open(page, 'light', 'pointer');
  await page.keyboard.press('Escape');
  // reopen before the close-time refocus frame can run
  await opener.dispatchEvent('click');
  await expect(page.locator(dialogSel)).toBeVisible();
  await page.waitForTimeout(600); // let any stale refocus frame fire
  expect(await inDialog(page)).toBe(true);
  await page.keyboard.press('Tab');
  expect(await inDialog(page)).toBe(true);
});

test('Close button returns focus to the opener', async ({ page }) => {
  const { opener, dialog } = await open(page, 'light', 'pointer');
  await dialog.getByRole('button', { name: 'Close menu' }).click();
  await expect(page.locator(dialogSel)).toHaveCount(0);
  await expect(opener).toBeFocused();
});

// Phone layout only (the popover is a pointer-first desktop surface and is not part of this claim).
test.describe('phone menu touch targets', () => {
  for (const theme of THEMES) {
    test(`controls are >= 44x44 with full hit areas (${theme})`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile-chromium', 'phone layout only');
      const { dialog } = await open(page, theme, 'pointer');
      const names = [
        'Start tour',
        'Close menu',
        'Text size Small',
        'Text size Default',
        'Text size Large',
        'Text size X-Large',
        'Open radio',
        'Play',
      ];
      const report: string[] = [];
      for (const n of names) {
        const b = dialog.getByRole('button', { name: n, exact: true });
        await expect(b, n).toBeVisible();
        const r = await b.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const pts = [
            [box.left + 3, box.top + 3],
            [box.right - 3, box.top + 3],
            [box.left + 3, box.bottom - 3],
            [box.right - 3, box.bottom - 3],
            [box.left + box.width / 2, box.top + box.height / 2],
          ];
          const hit = pts.every(([x, y]) => {
            const t = document.elementFromPoint(x, y);
            return !!t && (t === el || el.contains(t));
          });
          return { w: Math.round(box.width * 10) / 10, h: Math.round(box.height * 10) / 10, hit };
        });
        if (r.w < MIN || r.h < MIN || !r.hit) report.push(`${n} ${r.w}x${r.h} hit=${r.hit}`);
      }
      // group disclosure headers (one per group)
      const headers = dialog.locator('button[aria-controls^="navgroup-mobile-"]');
      const hn = await headers.count();
      expect(hn).toBeGreaterThan(0);
      for (let i = 0; i < hn; i++) {
        const box = await headers.nth(i).boundingBox();
        if (!box || box.height < MIN || box.width < MIN)
          report.push(`group header ${i} ${box?.width}x${box?.height}`);
      }
      expect(report, report.join('; ')).toEqual([]);
    });
  }
});

test('a Tab pressed before the next animation frame still stays inside the dialog', async ({
  page,
}) => {
  await mockBase44(page, { user: null, locations: {} });
  // Simulate a slow/throttled frame: initial focus must not depend on the next frame.
  await page.addInitScript(() => {
    window.requestAnimationFrame = (cb) => window.setTimeout(() => cb(performance.now()), 2500);
  });
  await page.goto('/about');
  const opener = page.getByRole('button', { name: 'Open menu' });
  await expect(opener).toBeVisible({ timeout: 20_000 });
  await opener.click();
  await expect(page.locator(dialogSel)).toBeVisible();
  await page.keyboard.press('Tab');
  expect(await inDialog(page), 'first Tab left the dialog').toBe(true);
  await page.keyboard.press('Shift+Tab');
  expect(await inDialog(page), 'Shift+Tab left the dialog').toBe(true);
});

// Landscape phones are wider than the md breakpoint, so they get the popover instead of the
// full-screen launcher. Touch devices (pointer: coarse) get 44px targets there; mouse keeps compact.
test('landscape phone popover: controls and links are >= 44px for touch', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'mobile-chromium', 'touch device only');
  await page.setViewportSize({ width: 844, height: 390 });
  const { dialog } = await open(page, 'light', 'pointer');
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
  // The popover springs in from 94% scale; measure only once its size has stopped changing.
  await expect
    .poll(async () => {
      const w1 = (await dialog.boundingBox())?.width ?? 0;
      await page.waitForTimeout(150);
      const w2 = (await dialog.boundingBox())?.width ?? 0;
      return Math.abs(w1 - w2) < 0.05 && w2 > 0;
    })
    .toBe(true);
  const small = await dialog.locator('button, a[href]').evaluateAll((els, min) => {
    const out: string[] = [];
    for (const el of els as HTMLElement[]) {
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const pts = [
        [r.left + 3, r.top + 3],
        [r.right - 3, r.top + 3],
        [r.left + 3, r.bottom - 3],
        [r.right - 3, r.bottom - 3],
      ];
      const hit = pts.every(([x, y]) => {
        const t = document.elementFromPoint(x, y);
        return !!t && (t === el || el.contains(t));
      });
      if (r.width < min || r.height < min || !hit) {
        out.push(
          `${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24)} ${r.width.toFixed(1)}x${r.height.toFixed(1)} hit=${hit}`,
        );
      }
    }
    return out;
  }, MIN);
  expect(small, small.join('; ')).toEqual([]);
});

// Escape and the Close button at the narrowest phone width and at short landscape. Close is
// polled (not sampled once) so a late focus return is distinguished from one that never happens.
for (const vp of [
  { name: '320x568 phone', width: 320, height: 568 },
  { name: '844x390 landscape', width: 844, height: 390 },
]) {
  test(`Escape and Close return focus to the opener at ${vp.name}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'phone emulation only');
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const { opener, dialog } = await open(page, 'matrix', 'pointer');
    await page.keyboard.press('Escape');
    await expect(page.locator(dialogSel)).toHaveCount(0);
    await expect(opener).toBeFocused();
    await opener.click();
    await expect(page.locator(dialogSel)).toBeVisible();
    await expect.poll(() => inDialog(page)).toBe(true);
    const t0 = Date.now();
    await dialog.getByRole('button', { name: 'Close menu' }).click();
    await expect(page.locator(dialogSel)).toHaveCount(0);
    await expect(opener).toBeFocused();
    // generous bound: this documents that return happens, and how long it took, not a UX promise
    expect(Date.now() - t0).toBeLessThan(5000);
  });
}

// Records every focus change from the click until the dialog is gone. A retrying toBeFocused()
// would hide focus landing on the closing dialog first, so assert the actual sequence.
for (const how of ['Escape', 'Close button'] as const) {
  test(`${how}: focus never lands back inside the closing dialog after it reaches the opener`, async ({
    page,
  }) => {
    const { opener, dialog } = await open(page, 'light', 'pointer');
    await page.evaluate((css) => {
      const w = window as unknown as { __f: string[] };
      w.__f = [];
      document.addEventListener(
        'focusin',
        (e) => {
          const t = e.target as HTMLElement;
          const inDlg = !!t.closest(css);
          w.__f.push(`${inDlg ? 'dialog' : 'page'}:${t.getAttribute('aria-label') || t.tagName}`);
        },
        true,
      );
    }, dialogCss);
    if (how === 'Escape') await page.keyboard.press('Escape');
    else await dialog.getByRole('button', { name: 'Close menu' }).click();
    await expect(page.locator(dialogSel)).toHaveCount(0);
    await expect(opener).toBeFocused();
    const seq = await page.evaluate(() => (window as unknown as { __f: string[] }).__f);
    const firstOpener = seq.indexOf('page:Open menu');
    expect(firstOpener, seq.join(' > ')).toBeGreaterThanOrEqual(0);
    expect(
      seq.slice(firstOpener).filter((x) => x.startsWith('dialog:')),
      seq.join(' > '),
    ).toEqual([]);
    expect(seq[seq.length - 1], seq.join(' > ')).toBe('page:Open menu');
  });
}
