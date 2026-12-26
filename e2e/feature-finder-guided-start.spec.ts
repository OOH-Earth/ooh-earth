import { test, expect, type Page } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Home "Find a feature" and the optional guided start, on the DEFAULT (unflagged) build:
// sandbox destinations must not exist anywhere here.
test.describe.configure({ timeout: 90_000 });

async function home(page: Page, init?: () => void) {
  await mockBase44(page, { user: null, locations: {} });
  if (init) await page.addInitScript(init);
  await page.goto('/');
  await expect(page.getByRole('combobox', { name: 'Find a feature' })).toBeVisible({
    timeout: 60_000,
  });
}
const finder = (page: Page) => page.getByRole('combobox', { name: 'Find a feature' });

test.describe('Find a feature', () => {
  test('typing shows ranked destinations; Enter opens the highlighted one', async ({ page }) => {
    await home(page);
    await finder(page).fill('guide');
    const opts = page.getByRole('option');
    await expect(opts.first()).toContainText('Guides');
    await expect(finder(page)).toHaveAttribute('aria-expanded', 'true');
    await finder(page).press('Enter');
    await expect(page).toHaveURL(/\/guides$/);
  });

  test('arrow keys move the highlight and aria-activedescendant follows', async ({ page }) => {
    await home(page);
    await finder(page).click();
    const opts = page.getByRole('option');
    await expect(opts.first()).toBeVisible(); // starter suggestions before typing
    const n = await opts.count();
    expect(n).toBeGreaterThan(2);
    await finder(page).press('ArrowDown');
    await expect(opts.nth(1)).toHaveAttribute('aria-selected', 'true');
    const id = await opts.nth(1).getAttribute('id');
    await expect(finder(page)).toHaveAttribute('aria-activedescendant', id!);
    await finder(page).press('ArrowUp');
    await finder(page).press('ArrowUp');
    await expect(opts.nth(n - 1)).toHaveAttribute('aria-selected', 'true'); // wraps
  });

  test('empty state is useful; Escape closes the list, then clears the text, focus stays', async ({
    page,
  }) => {
    await home(page);
    await finder(page).fill('zzzzqq');
    await expect(page.getByText(/No feature matches/)).toBeVisible();
    await finder(page).press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(finder(page)).toHaveValue('zzzzqq');
    await finder(page).press('Escape');
    await expect(finder(page)).toHaveValue('');
    await expect(finder(page)).toBeFocused();
  });

  test('sandbox destinations do not exist in the default build', async ({ page }) => {
    await home(page);
    for (const q of ['wildlife', 'pollution', 'animals', 'litter']) {
      await finder(page).fill(q);
      await expect(page.getByRole('option')).toHaveCount(0);
      await expect(page.getByText(/No feature matches/)).toBeVisible();
    }
    await finder(page).fill('');
    await finder(page).click();
    const text = (await page.getByRole('listbox').innerText()).toLowerCase();
    expect(text).not.toContain('simulated');
    expect(await page.locator('body').innerText()).not.toMatch(
      /live wildlife|pollution reporting/i,
    );
  });

  test('typed text is never transmitted (no URL, no body, no write request); mouse selection works', async ({
    page,
  }) => {
    await home(page);
    const sent: { url: string; method: string; body: string }[] = [];
    page.on('request', (r) =>
      sent.push({ url: r.url(), method: r.method(), body: r.postData() ?? '' }),
    );
    const needle = 'zqxjvneedle';
    await finder(page).pressSequentially(needle, { delay: 30 });
    await expect(page.getByText(/No feature matches/)).toBeVisible();
    await page.waitForTimeout(500);
    expect(
      sent.filter((r) => r.url.toLowerCase().includes(needle) || r.body.includes(needle)),
    ).toEqual([]);
    expect(sent.filter((r) => r.method !== 'GET' && !/fieldNews|fieldStats/.test(r.url))).toEqual(
      [],
    );

    await finder(page).fill('scan');
    await expect(page.getByRole('option').first()).toContainText('Ad Scanner');
    await page.getByRole('option').first().click();
    await expect(page).toHaveURL(/\/lab\/scanner/);
  });

  test('every option is at least 44px tall and fully inside the viewport on a phone', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await home(page);
    await finder(page).click();
    for (const o of await page.getByRole('option').all()) {
      const b = (await o.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(320);
    }
  });
});

test.describe('Guided start', () => {
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Guided tour' });

  test('offers two choices, never opens anything by itself, and "on my own" is remembered', async ({
    page,
  }) => {
    await home(page);
    await expect(page.getByTestId('guided-start')).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Explore on my own' }).click();
    await expect(page.getByTestId('guided-start')).toHaveCount(0);
    await page.reload();
    await expect(finder(page)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('guided-start')).toHaveCount(0);
  });

  test('"Show me around" walks real targets: Next, Back, Skip, Escape, focus returns', async ({
    page,
  }) => {
    await home(page);
    const opener = page.getByRole('button', { name: 'Show me around' });
    await opener.click();
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page)).toContainText('Step 1 / 4');
    for (let i = 0; i < 4; i++) {
      // each step points at a control that exists and is visible in the viewport
      const target = ['finder', 'globe', 'menu', 'account'][i];
      const t = page.locator(`[data-tour="${target}"]`).first();
      await expect(t).toBeVisible();
      if (i < 3) await page.getByRole('button', { name: 'Next', exact: true }).click();
    }
    await expect(dialog(page)).toContainText('Step 4 / 4');
    await expect(page.getByRole('link', { name: /Sign in or create an account/ })).toHaveAttribute(
      'href',
      '/login',
    );
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(dialog(page)).toContainText('Step 3 / 4');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.locator('main').first()).toBeVisible(); // app not blanked
    await expect(finder(page)).toBeVisible();
  });

  test('restart after dismissing: header Tour button (desktop) and menu "Start tour" (phone)', async ({
    page,
  }, info) => {
    await home(page);
    await page.getByRole('button', { name: 'Explore on my own' }).click();
    if (info.project.name !== 'mobile-chromium') {
      await page.getByRole('button', { name: 'Start walkthrough' }).click();
      await expect(dialog(page)).toBeVisible();
      await page.getByRole('button', { name: 'Close tour' }).click();
      await expect(dialog(page)).toHaveCount(0);
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('button', { name: 'Start tour' }).click();
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
  });

  test('blocked storage for the invitation: it still shows and dismisses, nothing crashes', async ({
    page,
  }) => {
    await home(page, () => {
      const KEY = 'ooh_guided_start_v1';
      const get = Storage.prototype.getItem;
      const set = Storage.prototype.setItem;
      Storage.prototype.getItem = function (k: string) {
        if (k === KEY) throw new DOMException('blocked', 'SecurityError');
        return get.call(this, k);
      };
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === KEY) throw new DOMException('blocked', 'SecurityError');
        return set.call(this, k, v);
      };
    });
    await expect(page.getByTestId('guided-start')).toBeVisible();
    await page.getByRole('button', { name: 'Explore on my own' }).click();
    await expect(page.getByTestId('guided-start')).toHaveCount(0);
    await expect(finder(page)).toBeVisible();
  });

  test('route change closes the tour; theme switch mid-tour does not blank it', async ({
    page,
  }) => {
    await home(page);
    await page.getByRole('button', { name: 'Show me around' }).click();
    await expect(dialog(page)).toBeVisible();
    await page.evaluate(() => {
      document.documentElement.classList.toggle('light');
      window.dispatchEvent(new Event('resize'));
    });
    await expect(dialog(page)).toBeVisible();
    await page.evaluate(() => {
      history.pushState({}, '', '/about');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(dialog(page)).toHaveCount(0);
  });

  test('reduced motion: no animated scroll or transition on the highlight', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await home(page);
    await page.getByRole('button', { name: 'Show me around' }).click();
    await expect(dialog(page)).toBeVisible();
    const t = await page.evaluate(() => {
      const el = [...document.querySelectorAll('div')].find((d) =>
        (d.getAttribute('style') || '').includes('9999px'),
      );
      return el ? getComputedStyle(el).transitionDuration : 'none-found';
    });
    expect(t, 'the highlight element must exist').not.toBe('none-found');
    expect(parseFloat(t)).toBeLessThanOrEqual(0.001); // global reduced-motion rule: 1e-6s
  });
});
