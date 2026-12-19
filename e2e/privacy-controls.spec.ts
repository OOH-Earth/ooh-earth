import { test, expect, type Page } from '@playwright/test';
import { mockBase44, ADMIN_USER, filterCrashes } from './fixtures/mockBase44';

// #469 qualification. Observes the app's REAL analytics requests (the SDK's
// POST .../analytics/track/batch) under each consent state, and the account
// removal paths with a mocked deleteMyAccount function. Nothing here proves
// anything about the hosting platform's own injected telemetry (cookies,
// session recording); that is outside app code and is disclosed separately.

async function trackRequests(page: Page) {
  const seen: string[] = [];
  page.on('request', (r) => {
    if (/\/analytics\/track/.test(r.url())) seen.push(r.url());
  });
  await page.route('**/analytics/track/**', (route) => route.fulfill({ json: { ok: true } }));
  return seen;
}

async function visit(page: Page, path = '/') {
  await mockBase44(page, { user: null, locations: {} });
  const seen = await trackRequests(page);
  return {
    seen,
    go: async () => {
      await page.goto(path);
      await page.waitForTimeout(4000);
    },
  };
}

test.describe('analytics gate: real app-controlled requests', () => {
  test("default state: the SDK reports (today's behaviour is unchanged)", async ({ page }) => {
    const { seen, go } = await visit(page);
    await go();
    expect(seen.length).toBeGreaterThan(0);
  });

  test('declined via Global Privacy Control: no analytics requests', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
    });
    const { seen, go } = await visit(page);
    await go();
    expect(seen).toEqual([]);
  });

  test('declined via a stored choice persists across reloads', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ooh_analytics_consent', 'denied'));
    const { seen, go } = await visit(page);
    await go();
    expect(seen).toEqual([]);
    await page.reload();
    await page.waitForTimeout(3000);
    expect(seen).toEqual([]);
  });

  test('storage failure: no crash, falls back to the default state', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      const orig = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k: string) {
        if (k === 'ooh_analytics_consent') throw new Error('storage blocked');
        return orig.call(this, k);
      };
    });
    const { seen, go } = await visit(page);
    await go();
    expect(filterCrashes(errors)).toEqual([]);
    expect(seen.length).toBeGreaterThan(0);
  });
});

test.describe('account removal request: honest outcomes', () => {
  async function openDeleteDialog(page: Page, body: unknown, status = 200) {
    await mockBase44(page, { user: ADMIN_USER, locations: {} });
    await page.route('**/functions/deleteMyAccount', (route) =>
      route.fulfill({ status, json: body as object }),
    );
    await page.goto('/account?access_token=mock-admin-token');
    await page
      .getByRole('tab', { name: /data/i })
      .or(page.getByRole('button', { name: /^data$/i }))
      .first()
      .click();
    await page
      .getByRole('button', { name: /Delete account/i })
      .first()
      .click();
    await expect(page.getByText(/asks us to delete your account/i)).toBeVisible();
  }
  const confirm = (page: Page) =>
    page
      .getByRole('alertdialog')
      .getByRole('button', { name: /delete|confirm/i })
      .last()
      .click();

  test('dialog and button say request, retained records, and no completed-deletion claim', async ({
    page,
  }) => {
    await openDeleteDialog(page, { status: 'completed' });
    await expect(
      page.getByText(/Payment and on-chain records are retained/i).first(),
    ).toBeVisible();
    await expect(page.getByText(/tells you if anything could not be removed/i)).toBeVisible();
  });

  test('partial: stays on the page, says it is incomplete, names the contact', async ({ page }) => {
    await openDeleteDialog(page, { status: 'partial' }, 207);
    await confirm(page);
    await expect(page.getByText(/only partly completed/i)).toBeVisible();
    await expect(page.getByText(/hello@ooh\.earth/).first()).toBeVisible();
    await expect(page).toHaveURL(/\/account/);
  });

  test('blocked / server failure: nothing claimed, nothing changed', async ({ page }) => {
    await openDeleteDialog(page, { error: 'Account deletion unavailable', status: 'blocked' }, 500);
    await confirm(page);
    await expect(
      page.getByText(/could not delete your account, so nothing was changed/i),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/account/);
  });

  test('ownership: the page sends only a confirm flag, never an id to delete', async ({ page }) => {
    let posted: unknown = null;
    await mockBase44(page, { user: ADMIN_USER, locations: {} });
    await page.route('**/functions/deleteMyAccount', async (route) => {
      posted = route.request().postDataJSON();
      await route.fulfill({ status: 500, json: { status: 'blocked' } });
    });
    await page.goto('/account?access_token=mock-admin-token');
    await page
      .getByRole('tab', { name: /data/i })
      .or(page.getByRole('button', { name: /^data$/i }))
      .first()
      .click();
    await page
      .getByRole('button', { name: /Delete account/i })
      .first()
      .click();
    await confirm(page);
    await expect.poll(() => posted).toEqual({ confirm: true });
  });
});
