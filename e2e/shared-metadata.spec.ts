import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// Lifecycle of the head metadata that blog, store-item and founder pages set
// through useSeo(). Browser DOM only: this says nothing about crawler HTML.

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

const USERS = {
  ada: {
    id: 'u-ada',
    handle: 'ada',
    full_name: 'Ada Pub',
    bio: 'Ada public bio.',
    region: 'Bangkok',
    email: 'ada-secret@example.test',
    profile_public: true,
  },
  bob: {
    id: 'u-bob',
    handle: 'bob',
    full_name: 'Bob Private',
    bio: 'BOB-PRIVATE-BIO',
    email: 'bob-secret@example.test',
    profile_public: false,
  },
  cy: {
    id: 'u-cy',
    handle: 'cy',
    full_name: 'Cy Pub',
    bio: 'x'.repeat(400),
    profile_public: true,
  },
};

test.describe('Founder metadata (public-profile contract only)', () => {
  test('uses only public fields; no email/region/private bio in the head', async ({ page }) => {
    await mockBase44(page, { user: null, otherUsers: USERS } as unknown as MockDb);
    await page.goto('/founders/ada');
    await expect(page).toHaveTitle('Ada Pub — OOH Earth');
    expect(await head(page, 'meta[name="description"]')).toBe('Ada public bio.');
    expect(await canonical(page)).toMatch(/\/founders\/ada$/);
    const html = await page.evaluate(() => document.head.innerHTML);
    expect(html).not.toContain('ada-secret');
    expect(html).not.toContain('Bangkok');
  });

  test('a long bio is capped in the description', async ({ page }) => {
    await mockBase44(page, { user: null, otherUsers: USERS } as unknown as MockDb);
    await page.goto('/founders/cy');
    await expect(page).toHaveTitle('Cy Pub — OOH Earth');
    const d = await head(page, 'meta[name="description"]');
    expect((d || '').length).toBeLessThanOrEqual(161);
  });

  test('public A then private B: B never inherits A or exposes B', async ({ page }) => {
    await mockBase44(page, { user: null, otherUsers: USERS } as unknown as MockDb);
    await page.goto('/founders/ada');
    await expect(page).toHaveTitle('Ada Pub — OOH Earth');

    await clientNav(page, '/founders/bob');
    await expect(page.getByRole('heading', { name: 'Profile not found' })).toBeVisible();
    await expect.poll(async () => page.title()).not.toContain('Ada Pub');
    const html = await page.evaluate(() => document.head.innerHTML);
    expect(html).not.toContain('Ada public bio');
    expect(html).not.toContain('BOB-PRIVATE');
    expect(await canonical(page)).toMatch(/\/founders\/bob$/);

    await clientNav(page, '/map');
    await expect(page).toHaveTitle('Field Atlas — OOH Earth');
    expect(await canonical(page)).toMatch(/\/map$/);
  });
});

const BLOG = {
  one: { slug: 'one', title: 'Post One', excerpt: 'Excerpt one.', body: 'Body one.' },
  two: { slug: 'two', title: 'Post Two', excerpt: 'Excerpt two.', body: 'Body two.' },
};

test.describe('Blog metadata lifecycle', () => {
  test('post A to post B to missing post, then leaving cleans up', async ({ page }) => {
    await mockBase44(page, { user: null } as MockDb);
    await page.route('**/functions/blog', (route) => {
      const slug = route.request().postDataJSON()?.slug;
      const post = (BLOG as Record<string, unknown>)[slug];
      return route.fulfill(
        post ? { json: { ok: true, post } } : { status: 404, json: { error: 'not found' } },
      );
    });
    await page.goto('/blog/one');
    await expect(page).toHaveTitle('Post One — OOH Earth Blog');
    expect(await head(page, 'meta[name="description"]')).toBe('Excerpt one.');

    await clientNav(page, '/blog/two');
    await expect(page).toHaveTitle('Post Two — OOH Earth Blog');
    expect(await canonical(page)).toMatch(/\/blog\/two$/);

    await clientNav(page, '/blog/missing');
    await expect.poll(async () => page.title()).not.toContain('Post');
    expect(await canonical(page)).toMatch(/\/blog\/missing$/);

    await clientNav(page, '/map');
    await expect(page).toHaveTitle('Field Atlas — OOH Earth');
    expect(await canonical(page)).toMatch(/\/map$/);
  });
});

const ITEMS = {
  s1: { id: 's1', title: 'Item One', subtitle: 'Sub one.', price_usd: 5, category: 'library' },
  s2: { id: 's2', title: 'Item Two', subtitle: 'Sub two.', price_usd: 7, category: 'library' },
};

// Restore this block when the page is restored (src/lib/publicPresentation.js).
test.describe.skip('Store item metadata lifecycle', () => {
  test('item A to item B to missing item, then leaving cleans up', async ({ page }) => {
    await mockBase44(page, { user: null } as MockDb);
    await page.route('**/functions/storeCatalog', (route) => {
      const id = route.request().postDataJSON()?.item_id;
      const item = (ITEMS as Record<string, unknown>)[id];
      return route.fulfill({ json: item ? { ok: true, item } : { ok: false } });
    });
    await page.goto('/store/s1');
    await expect(page).toHaveTitle('Item One — OOH Earth Store');

    await clientNav(page, '/store/s2');
    await expect(page).toHaveTitle('Item Two — OOH Earth Store');
    expect(await head(page, 'meta[name="description"]')).toBe('Sub two.');
    expect(await canonical(page)).toMatch(/\/store\/s2$/);

    await clientNav(page, '/store/nope');
    await expect.poll(async () => page.title()).not.toContain('Item');
    expect(await canonical(page)).toMatch(/\/store\/nope$/);

    await clientNav(page, '/map');
    await expect(page).toHaveTitle('Field Atlas — OOH Earth');
    expect(await canonical(page)).toMatch(/\/map$/);
    expect(await robots(page)).toBe('index, follow');
  });
});
