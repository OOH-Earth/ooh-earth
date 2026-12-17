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
  '/investor',
  '/console',
  '/portal/investor',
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
  '/CONSOLE',
  '/%69nvestor/',
  '/console?ref=x#capital',
  '/Portal/Investor',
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
  '/portal/client',
  '/investors',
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

// Signed-out and ordinary registered visitors see the same withdrawal, and no
// reachable page repeats the withdrawn figures.
const MEMBER = { id: 'user-member', email: 'member@example.com', role: 'user' };
const PITCH = /150k|70k–150k|pre-seed|~\$55k|~47\b|~2,000|~12,000|traction-premium/i;

for (const [who, user] of [
  ['signed out', null],
  ['registered', MEMBER],
] as const) {
  for (const path of ['/investor', '/console', '/portal/investor']) {
    test(`${who}: ${path} is unavailable with neutral metadata`, async ({ page }) => {
      await mockBase44(page, { user });
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'This page is unavailable' })).toBeVisible();
      await expect(page).toHaveTitle('Page unavailable — OOH Earth');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
      expect(await page.content()).not.toMatch(PITCH);
    });
  }

  for (const path of [
    '/',
    '/about',
    '/campaign',
    '/support',
    '/plans',
    '/careers',
    '/careers/partnerships-lead',
    '/portal/client',
    '/agency',
    '/account',
    '/sitemap',
    '/lab',
  ]) {
    test(`${who}: ${path} shows no withdrawn pitch or investor link`, async ({ page }) => {
      await mockBase44(page, { user });
      await page.goto(path);
      await page.waitForTimeout(2500);
      expect(await page.locator('body').innerText()).not.toMatch(PITCH);
      const hrefs = await page
        .locator('a[href^="/"]')
        .evaluateAll((links) => links.map((a) => a.getAttribute('href') as string));
      expect(hrefs.filter(isWithdrawn)).toEqual([]);
    });
  }
}

test('public lab and support pages promote no token or treasury', async ({ page }) => {
  await mockBase44(page, { user: null });
  await page.goto('/lab');
  await expect(page.locator('a[href="/lab/devices"]').first()).toBeVisible();
  await expect(page.getByText(/\$OOHEX|crypto chip/i)).toHaveCount(0);
  await page.goto('/support');
  await expect(page.getByRole('link', { name: 'See plans' })).toBeVisible();
  await expect(page.locator('a[href="/portfolio"]')).toHaveCount(0);
});

test('signed-out client portal visitors are sent to sign in, not a dead end', async ({ page }) => {
  await mockBase44(page, { user: null });
  await page.goto('/portal/client');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fportal%2Fclient$/);
});
