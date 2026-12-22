import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { mockBase44 } from './fixtures/mockBase44';

// Wildlife / Pollution SANDBOX. Everything here is mocked: no entity, function, upload or model
// call exists. The UI tests need a build with VITE_SANDBOX_WILDLIFE_POLLUTION=on and
// SANDBOX_E2E=1; on a normal build only the "routes are absent" test runs.
const SANDBOX = process.env.SANDBOX_E2E === '1';
// Lazy chunks plus image processing are slow on a busy machine; 30s was too tight.
test.describe.configure({ timeout: 90_000 });
const IMG1 = fileURLToPath(new URL('./fixtures/test-image.png', import.meta.url));
const IMG2 = fileURLToPath(new URL('./fixtures/test-image-2.png', import.meta.url));
const POLLUTION_SENTENCE =
  'Do not approach or touch unknown liquids, chemicals, sharp waste or sewage. For immediate danger, contact local emergency services or the relevant authority. OOH Earth is not an official reporting channel.';
const USER = { id: 'scout-wp', email: 'wp@oohearth.test', role: 'user', access: 'member' };
const LAT = '51.50735';
const LNG = '-0.12776';

async function setup(page: Page, user: Record<string, unknown> | null = USER, theme = 'light') {
  await mockBase44(page, { user, locations: {} });
  await page.addInitScript(
    ([t]) => {
      localStorage.setItem('ooh-theme', t);
      localStorage.setItem('ooh-portal-mode', JSON.stringify('list'));
    },
    [theme],
  );
}
const dlg = (page: Page) => page.getByTestId('observation-capture');
const next = (page: Page) => dlg(page).getByRole('button', { name: 'Next', exact: true }).click();

async function open(page: Page, route: '/wildlife' | '/pollution', signedIn = true) {
  // The app reads a session from ?access_token=; the mock accepts any value.
  await page.goto(signedIn ? `${route}?access_token=mock-member-token` : route);
  await page.getByTestId('list-add').click();
  await expect(dlg(page)).toBeVisible();
}

async function addPhotos(
  page: Page,
  files: (string | { name: string; mimeType: string; buffer: Buffer })[],
) {
  await dlg(page)
    .getByTestId('photo-input')
    .setInputFiles(files as any);
}

async function toDetails(page: Page, route: '/wildlife' | '/pollution') {
  await open(page, route);
  await next(page); // notice -> photos
  await addPhotos(page, [IMG1]);
  await expect(dlg(page).getByText(/1 ready/)).toBeVisible({ timeout: 20_000 });
  await next(page);
  await dlg(page).getByLabel('Latitude').fill(LAT);
  await dlg(page).getByLabel('Longitude').fill(LNG);
  await next(page);
}

test.describe('default build', () => {
  test.skip(SANDBOX, 'flagged build');
  test('routes are absent unless the sandbox flag is on (fails closed)', async ({ page }) => {
    await setup(page);
    for (const r of ['/wildlife', '/pollution']) {
      await page.goto(r);
      await expect(page.getByText('404')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId('observation-capture')).toHaveCount(0);
    }
  });
});

test.describe('sandbox UI (mocked)', () => {
  test.skip(!SANDBOX, 'needs a build with VITE_SANDBOX_WILDLIFE_POLLUTION=on and SANDBOX_E2E=1');

  test('wildlife: capture, review, pending; location never reaches the page or the network', async ({
    page,
  }) => {
    await setup(page);
    const apiCalls: string[] = [];
    const writes: string[] = []; // any non-read request at all, to any host
    page.on('request', (r) => {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method())) writes.push(`${r.method()} ${r.url()}`);
    });
    page.on('request', (r) => {
      const u = r.url();
      if (/\/(entities|functions)\//.test(u) && /wildlife|pollution|observation/i.test(u))
        apiCalls.push(u);
    });
    await open(page, '/wildlife');
    await expect(page.getByTestId('wildlife-notice')).toContainText(
      'Do not disturb, feed, bait or approach',
    );
    await next(page);
    await addPhotos(page, [IMG1, IMG2]);
    await expect(dlg(page).getByText(/2 ready/)).toBeVisible({ timeout: 20_000 });
    await next(page);
    await dlg(page).getByLabel('Latitude').fill(LAT);
    await dlg(page).getByLabel('Longitude').fill(LNG);
    await expect(page.getByTestId('wildlife-location-statement')).toContainText('hidden');
    await expect(dlg(page).getByRole('radio')).toHaveCount(0); // no public position choice exists for wildlife
    await next(page);
    await dlg(page).getByLabel('Group').selectOption('birds');
    await dlg(page).getByLabel('Note (optional)').fill('Two birds by the pond.');
    await dlg(page).getByLabel('Who may see it').selectOption('display');
    await next(page);
    await expect(page.getByTestId('review-position')).toHaveText('Hidden');
    await dlg(page).getByRole('button', { name: 'Send for review' }).click();
    await expect(page.getByTestId('saved-pending')).toContainText('Waiting for review');
    await expect(page.getByTestId('saved-pending')).toContainText('not public');
    await dlg(page).getByRole('button', { name: 'View my submissions' }).click();

    const card = page.getByTestId('observation-card');
    await expect(card).toHaveCount(1);
    await expect(page.getByTestId('status-pill')).toHaveText('Pending review (simulated)');
    await page.getByRole('button', { name: /^All/ }).first().click();
    await expect(page.getByTestId('observation-card')).toHaveCount(0); // pending is not public
    await page
      .getByRole('button', { name: /My submissions/ })
      .first()
      .click();
    await page.getByTestId('sandbox-approve').click();
    await page.getByRole('button', { name: /^All/ }).first().click();
    await expect(page.getByTestId('observation-card')).toHaveCount(1);
    await expect(page.getByTestId('observation-card')).toContainText('Location kept private');
    await expect(page.getByTestId('observation-card')).toContainText('Not verified');

    const html = await page.content();
    const text = await page.evaluate(() => document.body.innerText);
    for (const n of [LAT, LNG, '0.12776', '51.5073']) {
      expect(html.includes(n), `page HTML leaked ${n}`).toBe(false);
      expect(text.includes(n), `page text leaked ${n}`).toBe(false);
    }
    expect(
      apiCalls,
      'no entity or function call for wildlife/pollution exists in the sandbox',
    ).toEqual([]);
    // The app shell itself POSTs to two existing read-only data functions on every page (header
    // news/stats). Nothing else may be written: no upload, entity, model or notification call.
    const sandboxWrites = writes.filter((w) => !/\/functions\/(fieldNews|fieldStats)$/.test(w));
    expect(sandboxWrites, 'a full capture and submit sends no other write request').toEqual([]);
  });

  test('pollution: exact safety sentence, neutral wording, approximate area only', async ({
    page,
  }) => {
    await setup(page);
    await open(page, '/pollution');
    await expect(page.getByTestId('pollution-notice')).toHaveText(POLLUTION_SENTENCE);
    await next(page);
    await addPhotos(page, [IMG1]);
    await expect(dlg(page).getByText(/1 ready/)).toBeVisible({ timeout: 20_000 });
    await next(page);
    await dlg(page).getByLabel('Latitude').fill(LAT);
    await dlg(page).getByLabel('Longitude').fill(LNG);
    await expect(dlg(page).getByRole('radio', { name: /Approximate area/ })).toBeChecked();
    await expect(dlg(page).getByRole('radio', { name: 'Hidden' })).toBeVisible();
    await next(page);
    await dlg(page).getByLabel('Category').selectOption('litter');
    await dlg(page).getByLabel('Note (optional)').fill('bags at 51.50735, -0.12776');
    await expect(page.getByTestId('coordinate-warning')).toBeVisible();
    await dlg(page).getByLabel('Note (optional)').fill('This is toxic waste caused by a factory');
    await expect(page.getByTestId('wording-warning')).toBeVisible();
    await dlg(page).getByLabel('Note (optional)').fill('Some bags next to the path.');
    await expect(page.getByTestId('wording-warning')).toHaveCount(0);
    await dlg(page).getByLabel('Who may see it').selectOption('display');
    await next(page);
    await expect(page.getByTestId('review-position')).toContainText('Approximate area');
    await dlg(page).getByRole('button', { name: 'Send for review' }).click();
    await dlg(page).getByRole('button', { name: 'View my submissions' }).click();
    await page.getByTestId('sandbox-approve').click();
    await page.getByRole('button', { name: /^All/ }).first().click();
    const card = page.getByTestId('observation-card');
    await expect(card).toContainText('Approximate area');
    await expect(card).toContainText('Not a measurement');
    const html = await page.content();
    for (const n of [LAT, LNG]) expect(html.includes(n), `leaked ${n}`).toBe(false);
  });

  test('AI draft is labelled, optional, and needs an explicit review before sending', async ({
    page,
  }) => {
    await setup(page);
    await toDetails(page, '/wildlife');
    await dlg(page).getByLabel('Group').selectOption('mammals');
    await expect(dlg(page).getByRole('button', { name: 'Get a draft suggestion' })).toBeDisabled();
    await dlg(page)
      .getByRole('radio', { name: /test-image/ })
      .check();
    await dlg(page).getByRole('button', { name: 'Get a draft suggestion' }).click();
    const res = page.getByTestId('ai-result');
    await expect(res).toContainText('Suggested by AI. Not verified.');
    await expect(res).toContainText('not calibrated');
    await expect(dlg(page).getByLabel('Group')).toHaveValue('mammals'); // the AI never sets the contributor's group
    await next(page);
    await expect(dlg(page).getByRole('button', { name: 'Send for review' })).toBeDisabled();
    await expect(dlg(page)).toContainText('does not confirm a species');
    await dlg(page).getByRole('checkbox').check();
    await expect(dlg(page).getByRole('button', { name: 'Send for review' })).toBeEnabled();
  });

  test('photo limits and failures: nine at most; a bad file blocks Next until removed', async ({
    page,
  }) => {
    await setup(page);
    await open(page, '/wildlife');
    await next(page);
    const png = fs.readFileSync(IMG1);
    const many = Array.from({ length: 10 }, (_, i) => ({
      name: `p${i}.png`,
      mimeType: 'image/png',
      buffer: png,
    }));
    await addPhotos(page, many);
    await expect(dlg(page).getByText(/9 of 9 added/)).toBeVisible({ timeout: 30_000 });
    await expect(
      dlg(page)
        .getByRole('status')
        .filter({ hasText: /You can add up to 9 photos/ }),
    ).toBeVisible();
    for (let i = 0; i < 9; i++)
      await dlg(page)
        .getByRole('button', { name: `Remove p${i}.png` })
        .click();
    await addPhotos(page, [
      { name: 'fake.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not an image') },
    ]);
    await expect(dlg(page).getByText(/fake\.jpg · failed/)).toBeVisible({ timeout: 20_000 });
    await expect(dlg(page).getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
    // Retry re-processes the file (it fails again) instead of leaving it stuck as "queued"
    await dlg(page).getByRole('button', { name: 'Retry' }).click();
    await expect(dlg(page).getByText(/fake\.jpg · failed/)).toBeVisible({ timeout: 20_000 });
    await expect(dlg(page).getByText(/fake\.jpg · queued/)).toHaveCount(0);
    await dlg(page).getByRole('button', { name: 'Remove fake.jpg' }).click();
    await addPhotos(page, [IMG1]);
    await expect(dlg(page).getByRole('button', { name: 'Next', exact: true })).toBeEnabled({
      timeout: 20_000,
    });
  });

  test('drafts: recovered for the same account, invisible to another, photos not kept', async ({
    page,
  }) => {
    await setup(page);
    await page.addInitScript(() => {
      // a draft that belongs to someone else on this device must never appear
      if (!localStorage.getItem('ooh_obs_drafts_v1'))
        localStorage.setItem(
          'ooh_obs_drafts_v1',
          JSON.stringify([
            {
              id: 'foreign',
              owner: 'someone-else',
              domain: 'wildlife',
              note: 'FOREIGN',
              saved_at: 1,
            },
          ]),
        );
    });
    await open(page, '/wildlife');
    await expect(page.getByTestId('draft-list')).toHaveCount(0);
    await next(page);
    await addPhotos(page, [IMG1]);
    await expect(dlg(page).getByText(/1 ready/)).toBeVisible({ timeout: 20_000 });
    await next(page);
    await dlg(page).getByLabel('Latitude').fill(LAT);
    await dlg(page).getByLabel('Longitude').fill(LNG);
    await next(page);
    await dlg(page).getByLabel('Note (optional)').fill('draft-note-abc');
    await expect(dlg(page).getByText(/Simulated draft saved in this browser only/)).toBeVisible();
    // the exact position must not be written to localStorage in any form
    const read = () => page.evaluate(() => localStorage.getItem('ooh_obs_drafts_v1') || '');
    await expect.poll(read).toContain('draft-note-abc'); // autosave is debounced
    const stored = await read();
    expect(stored).not.toContain(LAT);
    expect(stored).not.toContain(LNG);
    expect(stored).not.toContain('private_position');
    await page.keyboard.press('Escape');
    await expect(dlg(page)).toHaveCount(0);
    await page.reload();
    await page.getByTestId('list-add').click();
    const list = page.getByTestId('draft-list');
    await expect(list).toContainText('draft-note-abc');
    await expect(list).not.toContainText('FOREIGN');
    await list.getByRole('button', { name: /Resume/ }).click();
    await expect(dlg(page).getByText(/0 of 9 added/)).toBeVisible(); // photos are not stored
    // the position is not stored either: it has to be entered again
    await expect(dlg(page).getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  });

  test('discarding several drafts in a row removes each row', async ({ page }) => {
    await setup(page);
    await page.addInitScript(() => {
      if (!localStorage.getItem('ooh_obs_drafts_v1'))
        localStorage.setItem(
          'ooh_obs_drafts_v1',
          JSON.stringify(
            ['alpha', 'bravo'].map((n, i) => ({
              id: `seed-${n}`,
              owner: 'scout-wp',
              domain: 'wildlife',
              note: `note-${n}`,
              saved_at: i + 1,
            })),
          ),
        );
    });
    await open(page, '/wildlife');
    const list = page.getByTestId('draft-list');
    await expect(list).toContainText('note-alpha');
    await expect(list).toContainText('note-bravo');
    await page.getByRole('button', { name: /Discard draft note-bravo/ }).click();
    await expect(list).not.toContainText('note-bravo');
    await page.getByRole('button', { name: /Discard draft note-alpha/ }).click();
    await expect(page.getByTestId('draft-list')).toHaveCount(0);
  });

  test('after a save, closing and reopening starts a fresh form; drafts can be discarded', async ({
    page,
  }) => {
    await setup(page);
    await toDetails(page, '/wildlife');
    await dlg(page).getByLabel('Group').selectOption('birds');
    await next(page);
    await dlg(page).getByRole('button', { name: 'Send for review' }).click();
    await expect(page.getByTestId('saved-pending')).toBeVisible();
    await dlg(page).getByRole('button', { name: 'View my submissions' }).click();
    await expect(dlg(page)).toHaveCount(0);
    await page.getByTestId('list-add').click();
    await expect(page.getByTestId('draft-list')).toHaveCount(0); // a submitted entry is not a draft
    await expect(page.getByTestId('saved-pending')).toHaveCount(0); // not the old result
    await expect(page.getByTestId('wildlife-notice')).toBeVisible(); // back at step one
    // a draft appears after autosave, then can be discarded
    await next(page);
    await addPhotos(page, [IMG1]);
    await expect(dlg(page).getByText(/1 ready/)).toBeVisible({ timeout: 20_000 });
    await next(page);
    await dlg(page).getByLabel('Latitude').fill(LAT);
    await dlg(page).getByLabel('Longitude').fill(LNG);
    await next(page);
    await dlg(page).getByLabel('Note (optional)').fill('to-be-discarded');
    await expect(dlg(page).getByText(/Simulated draft saved in this browser only/)).toBeVisible();
    await page.keyboard.press('Escape');
    await page.reload(); // the open form keeps its own state; recovery is what a reload offers
    await page.getByTestId('list-add').click();
    await expect(page.getByTestId('draft-list')).toContainText('to-be-discarded');
    await page.getByRole('button', { name: /Discard draft to-be-discarded/ }).click();
    await expect(page.getByTestId('draft-list')).toHaveCount(0);
  });

  test('signed-out visitors cannot add observations', async ({ page }) => {
    await setup(page, null);
    await open(page, '/wildlife', false);
    await expect(page.getByTestId('signin-required')).toBeVisible();
    await expect(dlg(page).getByTestId('photo-input')).toHaveCount(0);
    await expect(dlg(page).getByRole('link', { name: 'Sign in' })).toBeVisible();
  });

  for (const theme of ['light', 'dark', 'matrix']) {
    test(`capture dialog: keyboard, targets and axe in ${theme}`, async ({ page }, info) => {
      await setup(page, USER, theme);
      await open(page, '/pollution');
      // focus is inside, Escape closes and returns to the opener
      expect(
        await page.evaluate(
          () =>
            !!document
              .querySelector('[data-testid=observation-capture]')
              ?.contains(document.activeElement),
        ),
      ).toBe(true);
      const small = await dlg(page)
        .locator('button, select, textarea, input[type=text], input:not([type])')
        .evaluateAll((els) =>
          (els as HTMLElement[])
            .filter((e) => e.getBoundingClientRect().width > 0)
            .map((e) => ({
              n: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20),
              w: e.getBoundingClientRect().width,
              h: e.getBoundingClientRect().height,
            }))
            .filter((r) => r.h < 43.9 || r.w < 43.9),
        );
      expect(small, JSON.stringify(small)).toEqual([]);
      const results = await new AxeBuilder({ page })
        .include('[data-testid=observation-capture]')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const bad = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(
        bad.map((v) => `${v.id}: ${v.nodes.length}`),
        `axe (${theme}, ${info.project.name})`,
      ).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(dlg(page)).toHaveCount(0);
    });
  }
});
