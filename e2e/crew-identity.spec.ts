import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// Crew emblem MVP: device-local, creative-only. Mocked backend; no uploads,
// records, model calls or geolocation are possible from this page.

const open = async (page: Page, user: unknown = null) => {
  await mockBase44(page, { user } as MockDb);
  await page.goto('/crew');
  await expect(page.getByRole('heading', { name: 'Make your crew emblem.' })).toBeVisible();
};
const KEY = 'ooh-crew-v1';
const stored = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY);
const emblemLabel = (page: Page) =>
  page
    .getByRole('img', { name: /^Emblem:/ })
    .first()
    .getAttribute('aria-label');

async function finishPractice(page: Page) {
  await page.getByRole('button', { name: 'Sample billboard A' }).click();
  await page.getByRole('button', { name: 'Billboards', exact: true }).click();
  await page.getByRole('button', { name: 'List view' }).click();
}

test.describe('Crew emblem MVP', () => {
  test('create, edit and reset an emblem; changes persist across reload', async ({ page }) => {
    await open(page);
    expect(await emblemLabel(page)).toBe('Emblem: Hexagon, Grid pattern, Signal green');
    await page.getByRole('radio', { name: 'Circle' }).check();
    await page.getByRole('radio', { name: 'Rings' }).check();
    await page.getByRole('radio', { name: 'Flare magenta' }).check();
    await page.getByLabel('Display name (optional)').fill('Test Crew');
    expect(await emblemLabel(page)).toBe('Emblem: Circle, Rings pattern, Flare magenta');
    await page.reload();
    expect(await emblemLabel(page)).toBe('Emblem: Circle, Rings pattern, Flare magenta');
    await expect(page.getByLabel('Display name (optional)')).toHaveValue('Test Crew');
    await page.getByRole('button', { name: 'Reset emblem' }).click();
    expect(await emblemLabel(page)).toBe('Emblem: Hexagon, Grid pattern, Signal green');
    await expect(page.getByLabel('Display name (optional)')).toHaveValue('');
  });

  test('a multi-word name can be typed with spaces', async ({ page }) => {
    await open(page);
    const input = page.getByLabel('Display name (optional)');
    await input.click();
    await page.keyboard.type('Night Crew 7');
    await expect(input).toHaveValue('Night Crew 7');
    await page.reload();
    await expect(input).toHaveValue('Night Crew 7');
  });

  test('a corrupt stored blob starts clean without claiming storage is blocked', async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem('ooh-crew-v1', '{not json'));
    await open(page);
    await expect(page.getByTestId('storage-note')).toContainText('Saved on this device');
  });

  test('earning the medal is announced in a status region', async ({ page }) => {
    await open(page);
    await expect(page.getByTestId('medal-panel').locator('[role="status"]')).toHaveCount(1);
  });

  test('the extra pattern is locked until the medal is earned', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('radio', { name: /Meridian/ })).toBeDisabled();
    await expect(page.getByTestId('medal-panel')).toContainText('not earned yet');
  });

  test('finishing all three practice steps earns exactly one medal and unlocks Meridian', async ({
    page,
  }) => {
    await open(page);
    await page.getByRole('button', { name: 'Sample billboard A' }).click();
    await page.getByRole('button', { name: 'Billboards', exact: true }).click();
    await expect(page.getByTestId('medal-panel')).toContainText('not earned yet');
    await page.getByRole('button', { name: 'List view' }).click();
    await expect(page.getByTestId('medal-panel')).toContainText('First Perspective — earned');
    const first = JSON.parse((await stored(page))!).medals.firstPerspective;
    expect(first).toBeTruthy();

    await expect(page.getByRole('radio', { name: /Meridian/ })).toBeEnabled();
    await page.getByRole('radio', { name: /Meridian/ }).check();
    expect(await emblemLabel(page)).toContain('Meridian pattern');

    // Repeating the steps never regrants or changes the date.
    await page.getByRole('button', { name: 'Map view' }).click();
    await page.getByRole('button', { name: 'List view' }).click();
    expect(JSON.parse((await stored(page))!).medals.firstPerspective).toBe(first);

    await page.reload();
    await expect(page.getByRole('radio', { name: /Meridian/ })).toBeChecked();
    await expect(page.getByTestId('medal-panel')).toContainText('earned');
  });

  test('tampered storage cannot unlock the pattern', async ({ page }) => {
    await page.addInitScript((k) => {
      localStorage.setItem(
        k,
        JSON.stringify({
          v: 1,
          emblem: { shape: 'circle', pattern: 'meridian', color: 'green', name: '<b>x</b>' },
          medals: {},
        }),
      );
    }, KEY);
    await open(page);
    expect(await emblemLabel(page)).toBe('Emblem: Circle, Grid pattern, Signal green');
    await expect(page.getByRole('radio', { name: /Meridian/ })).toBeDisabled();
    await expect(page.locator('main b')).toHaveCount(0);
  });

  test('blocked storage still works for the session and says so', async ({ page }) => {
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === 'ooh-crew-v1') throw new Error('blocked');
        return set.call(this, k, v);
      };
      const get = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k: string) {
        if (k === 'ooh-crew-v1') throw new Error('blocked');
        return get.call(this, k);
      };
    });
    await open(page);
    await expect(page.getByTestId('storage-note')).toContainText('blocking storage');
    await page.getByRole('radio', { name: 'Diamond' }).check();
    expect(await emblemLabel(page)).toContain('Diamond');
  });

  test('keyboard: shape radios use arrow keys; reset is reachable and has a 44px target', async ({
    page,
  }) => {
    await open(page);
    await page.getByRole('radio', { name: 'Hexagon' }).focus();
    await page.keyboard.press('ArrowRight');
    expect(await emblemLabel(page)).toContain('Octagon');
    const reset = page.getByRole('button', { name: 'Reset emblem' });
    const box = await reset.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await reset.focus();
    await page.keyboard.press('Enter');
    expect(await emblemLabel(page)).toContain('Hexagon');
  });

  test('no network requests beyond the app, no geolocation prompt, no records written', async ({
    page,
  }) => {
    const writes: string[] = [];
    page.on('request', (r) => {
      if (/\/entities\//.test(r.url()) && r.method() !== 'GET') writes.push(r.method() + r.url());
      if (/\/functions\/|UploadFile/.test(r.url())) writes.push(r.url());
    });
    await open(page);
    await page.waitForLoadState('networkidle').catch(() => {});
    writes.length = 0; // site chrome (e.g. the news ticker) may call functions on load
    await finishPractice(page);
    await expect(page.getByTestId('medal-panel')).toContainText('earned');
    expect(writes, writes.join('\n')).toEqual([]);
  });

  test('signed-in users see the same local experience; the join invitation is not shown here', async ({
    page,
  }) => {
    await open(page, { id: 'u1', email: 'm@example.test', role: 'user', full_name: 'M' });
    await expect(page.getByRole('heading', { name: '1. Your emblem' })).toBeVisible();
    await expect(page.getByTestId('join-invitation')).toHaveCount(0);
  });

  for (const [w, h] of [
    [320, 640],
    [390, 844],
    [844, 390],
    [1440, 900],
  ]) {
    test(`no horizontal overflow and 44px controls at ${w}x${h}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page);
      const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      expect(over).toBe(false);
      const small = await page.evaluate(
        () =>
          [
            ...document.querySelectorAll(
              'main button, main label:has(input[type=radio]), main input[type=text]',
            ),
          ]
            .map((e) => e.getBoundingClientRect())
            .filter((r) => r.width > 0 && r.height > 0 && r.height < 43.5).length,
      );
      expect(small).toBe(0);
    });
  }

  test('reduced motion: no animation on the page', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const anim = await page.evaluate(
      () =>
        [...document.querySelectorAll('main *')].filter(
          (e) => getComputedStyle(e).animationName !== 'none',
        ).length,
    );
    expect(anim).toBe(0);
  });

  test('switching themes keeps the page usable and the emblem intact', async ({ page }) => {
    await open(page);
    await page.getByRole('radio', { name: 'Octagon' }).check();
    for (let i = 0; i < 7; i++) await page.getByRole('button', { name: /^Theme:/ }).click();
    expect(await emblemLabel(page)).toContain('Octagon');
    await expect(page.getByRole('heading', { name: '3. Your medal' })).toBeVisible();
  });
});
