import { test, expect } from '@playwright/test';
import { mockBase44, ADMIN_USER } from './fixtures/mockBase44';
import { isWithdrawn } from '../src/lib/publicPresentation';

// Public-presentation containment (src/lib/publicPresentation.js).
const WITHDRAWN_PATHS = [
  '/store',
  '/store/item-1',
  '/zora',
  '/inhome',
  '/trash',
  '/card',
  '/journey',
  '/guides',
  '/investor-access',
  '/capital/impact-grants',
  '/capital/philanthropic',
  '/capital/retro-pgf',
  '/capital/civic-tech',
  // Spellings the router also matches.
  '/ZORA',
  '/Store/',
  '/%7Aora',
  '/zora?ref=x#top',
  '/investor-access?returnTo=https://example.com',
];

for (const path of WITHDRAWN_PATHS) {
  test(`${path} shows only the unavailable notice, unindexed and unredirected`, async ({
    page,
  }) => {
    const calls: string[] = [];
    page.on('request', (r) => calls.push(r.url()));
    await mockBase44(page, { user: null });
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'This page is unavailable' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('input[type="file"], #ic')).toHaveCount(0);
    const url = new URL(page.url());
    // Same origin, same path: no redirect, whatever the query string asks for.
    const asked = new URL(path, url.origin);
    expect(url.pathname).toBe(asked.pathname);
    expect(calls.filter((u) => /storeCatalog|StoreItem|Mint|investorAccess/.test(u))).toEqual([]);
  });
}

// The guard must not swallow neighbouring or nested routes.
for (const path of [
  '/',
  '/map',
  '/support',
  '/plans',
  '/store/admin',
  '/Store/Admin/',
  '/store//admin',
  '/store/%61dmin',
  '/location/zora',
  '/blog/store',
  '/careers/card',
  '/lab/coin',
  '/investor',
  '/console',
  '/cards',
]) {
  test(`${path} is not treated as withdrawn`, () => {
    expect(isWithdrawn(path)).toBe(false);
  });
}

test('admin still reaches /store/admin', async ({ page }) => {
  await mockBase44(page, { user: ADMIN_USER });
  await page.goto('/store/admin');
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'This page is unavailable' })).toHaveCount(0);
});

for (const path of [
  '/',
  '/about',
  '/what-is-ooh-earth',
  '/support',
  '/plans',
  '/campaign',
  '/careers',
  '/contact',
  '/scan',
  '/field-id',
  '/operative',
  '/report',
  '/regions',
  '/categories',
  '/access-keys',
  '/lab',
  '/adbusting',
  '/graffiti',
  '/blog',
]) {
  test(`${path} links to no withdrawn page`, async ({ page }) => {
    await mockBase44(page, { user: null });
    await page.goto(path);
    await expect(page.locator('a[href]').first()).toBeAttached();
    await page.waitForTimeout(1500); // lazy sections; Home never goes network-idle
    const hrefs = await page
      .locator('a[href^="/"]')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href') as string));
    expect(hrefs.filter(isWithdrawn)).toEqual([]);
  });
}

for (const path of ['/campaign', '/support', '/plans']) {
  test(`${path} offers no payment or external funding links`, async ({ page }) => {
    await mockBase44(page, { user: null });
    await page.goto(path);
    await expect(page.getByText('Donations are paused').first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: /donate now|support as|log in to support/i }),
    ).toHaveCount(0);
    await expect(
      page.locator(
        'a[href*="pump.fun"], a[href*="zora.co"], a[href*="donorbox"], a[href*="framer.wiki"]',
      ),
    ).toHaveCount(0);
  });
}
