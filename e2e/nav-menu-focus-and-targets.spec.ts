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
        const { opener, dialog } = await open(page, theme, how);
        const count = await dialog
          .locator(
            'a[href], button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])',
          )
          .evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0).length);
        // forward through every control plus a wrap, then backward through a wrap
        for (let i = 0; i < count + 2; i++) {
          await page.keyboard.press('Tab');
          expect(await inDialog(page), `Tab #${i + 1} left the dialog`).toBe(true);
        }
        for (let i = 0; i < count + 2; i++) {
          await page.keyboard.press('Shift+Tab');
          expect(await inDialog(page), `Shift+Tab #${i + 1} left the dialog`).toBe(true);
        }
        await page.keyboard.press('Escape');
        await expect(page.locator(dialogSel)).toHaveCount(0);
        await expect(opener).toBeFocused();
      });
    }
  });
}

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
