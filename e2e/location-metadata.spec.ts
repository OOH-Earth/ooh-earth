import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// Browser-side head metadata lifecycle for /location/:id, plus the "no custom
// preview image" rule for Home/About/locations. These test the DOM after the app
// runs. They say nothing about what a crawler that does not run JS receives.

const base = { type: 'billboard', lat: 13.7, lng: 100.5, image_url: '' };
const LOCS = {
  a: { ...base, id: 'a', title: 'Ad scan · Alpha', status: 'verified', notes: 'Alpha notes.' },
  b: { ...base, id: 'b', title: 'Ad scan · Bravo', status: 'verified', notes: 'Bravo notes.' },
  p: {
    ...base,
    id: 'p',
    title: 'Ad scan · PrivatePending',
    status: 'pending',
    notes: 'SECRET-PENDING-NOTE',
    image_url: 'https://example.test/secret-private.jpg',
  },
};

const head = (page: Page, sel: string) =>
  page.evaluate((s) => document.head.querySelector(s)?.getAttribute('content') ?? null, sel);
const canonical = (page: Page) =>
  page.evaluate(() => document.head.querySelector('link[rel="canonical"]')?.getAttribute('href'));
const robots = (page: Page) => head(page, 'meta[name="robots"]');
const clientNav = (page: Page, path: string) =>
  page.evaluate((p) => {
    window.history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);

test.describe('Location metadata lifecycle (browser DOM only)', () => {
  test('a verified record sets its own title, description and canonical; no image', async ({
    page,
  }) => {
    await mockBase44(page, { user: null, locations: LOCS } as MockDb);
    await page.goto('/location/a');
    await expect(page).toHaveTitle('Ad scan · Alpha — OOH Earth');
    expect(await head(page, 'meta[name="description"]')).toBe('Alpha notes.');
    expect(await head(page, 'meta[property="og:title"]')).toBe('Ad scan · Alpha — OOH Earth');
    expect(await canonical(page)).toMatch(/\/location\/a$/);
    expect(await head(page, 'meta[property="og:image"]')).toBeNull();
    expect(await head(page, 'meta[name="twitter:image"]')).toBeNull();
    expect(await robots(page)).toBe('index, follow');
  });

  test('navigating A to B without reload updates, then leaving cleans up', async ({ page }) => {
    await mockBase44(page, { user: null, locations: LOCS } as MockDb);
    await page.goto('/location/a');
    await expect(page).toHaveTitle('Ad scan · Alpha — OOH Earth');

    await clientNav(page, '/location/b');
    await expect(page).toHaveTitle('Ad scan · Bravo — OOH Earth');
    expect(await head(page, 'meta[name="description"]')).toBe('Bravo notes.');
    expect(await canonical(page)).toMatch(/\/location\/b$/);
    expect(await page.locator('script[data-seo="page"]').count()).toBe(0);

    await clientNav(page, '/map');
    await expect(page).toHaveTitle('Field Atlas — OOH Earth');
    expect(await head(page, 'meta[name="description"]')).not.toContain('Bravo');
    expect(await canonical(page)).toMatch(/\/map$/);
  });

  test('a pending record never reaches the head and is not indexable', async ({ page }) => {
    await mockBase44(page, { user: null, locations: LOCS } as MockDb);
    await page.goto('/location/p');
    await expect(page).toHaveTitle('Location record — OOH Earth');
    await expect.poll(() => robots(page)).toBe('noindex, nofollow');
    const html = await page.evaluate(() => document.head.innerHTML);
    expect(html).not.toContain('PrivatePending');
    expect(html).not.toContain('SECRET-PENDING-NOTE');
    expect(html).not.toContain('secret-private');
    expect(await robots(page)).toBe('noindex, nofollow');
    expect(await head(page, 'meta[property="og:image"]')).toBeNull();
  });

  test('an unknown record gets a neutral not-found head and noindex', async ({ page }) => {
    await mockBase44(page, { user: null, locations: LOCS } as MockDb);
    await page.goto('/location/does-not-exist');
    await expect(page.getByRole('heading', { name: 'Location not found' })).toBeVisible();
    await expect(page).toHaveTitle('Location not found — OOH Earth');
    expect(await robots(page)).toBe('noindex, nofollow');
  });
});

test.describe('No custom preview image on Home and About', () => {
  for (const [path, title] of [
    ['/', 'OOH Earth — Street Art & Adbusting Maps'],
    ['/about', 'About — OOH Earth'],
  ] as const) {
    test(`${path} keeps title/description/canonical and sets no image`, async ({ page }) => {
      await mockBase44(page, { user: null, locations: {} } as MockDb);
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      expect(await head(page, 'meta[name="description"]')).toBeTruthy();
      expect(await canonical(page)).toMatch(new RegExp(`${path === '/' ? '/' : path}$`));
      expect(await head(page, 'meta[property="og:image"]')).toBeNull();
      expect(await head(page, 'meta[name="twitter:image"]')).toBeNull();
      expect(await head(page, 'meta[name="twitter:card"]')).toBe('summary');
      expect(await robots(page)).toBe('index, follow');
    });
  }
});
