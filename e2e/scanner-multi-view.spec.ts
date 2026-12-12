import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Multiple photos are different views of ONE asset: one scanAd request, one
// report. These tests use a mocked scanAd and check the request the page
// builds and the wording it shows. They do not (and cannot) show that the model
// analyses the images well.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMG1 = path.join(__dirname, 'fixtures', 'test-image.png');
const IMG2 = path.join(__dirname, 'fixtures', 'test-image-2.png');

test.use({ viewport: { width: 390, height: 844 } });

const user = { id: 'u1', email: 'member@example.com', role: 'user', full_name: 'Member' };

async function openScanner(page: Page, scanAdReply: (body: any) => any) {
  await mockBase44(page, { user } as never);
  await page.route('**/entities/LabPrototype*', (route) => {
    const q = new URL(route.request().url()).searchParams.get('q') || '';
    return route.fulfill({
      json: q.includes('/lab/scanner')
        ? [{ id: 'lab-scanner', path: '/lab/scanner', access: 'public' }]
        : [],
    });
  });
  const bodies: any[] = [];
  await page.route('**/functions/scanAd', (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    bodies.push(body);
    const r = scanAdReply(body);
    if (r === 'fail') return route.fulfill({ status: 500, json: { error: 'boom' } });
    return route.fulfill({
      json: {
        detection: { is_advertising: true, brand_name: 'Mock Brand', surface_type: 'billboard' },
        ...r,
      },
    });
  });
  await page.goto('/lab/scanner');
  await expect(page.getByRole('heading', { name: /Ad Scanner/i })).toBeVisible({
    timeout: 15_000,
  });
  return bodies;
}

const fileInput = (page: Page) =>
  page.getByRole('button', { name: 'Upload images' }).locator('input[type="file"]');
const tiles = (page: Page) => page.locator('button[aria-label="Remove photo"]');
const run = (page: Page) => page.getByRole('button', { name: /Run detection/i });

async function add(page: Page, n: number) {
  await fileInput(page).setInputFiles(Array.from({ length: n }, (_, i) => (i % 2 ? IMG2 : IMG1)));
  await expect(tiles(page)).toHaveCount(n);
}

test.describe('multi-view scan request', () => {
  test('one photo keeps the legacy single-image request shape', async ({ page }) => {
    const bodies = await openScanner(page, () => ({}));
    await add(page, 1);
    await run(page).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    expect(bodies).toHaveLength(1);
    expect(Object.keys(bodies[0])).toEqual(['file_url']);
    await expect(page.getByTestId('photo-scope-note')).toHaveText('This photo was analysed.');
  });

  test('two photos go in ONE request, cover first, and the result reports both', async ({
    page,
  }) => {
    const bodies = await openScanner(page, () => ({ images_submitted: 2 }));
    await add(page, 2);
    await run(page).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    expect(bodies).toHaveLength(1);
    expect(bodies[0].file_urls).toHaveLength(2);
    expect(bodies[0].file_urls[0]).toBe(bodies[0].file_url);
    expect(new Set(bodies[0].file_urls).size).toBe(2);
    await expect(page.getByTestId('photo-scope-note')).toHaveText(
      '2 photos were submitted together for one analysis as views of one location.',
    );
  });

  test('changing the cover reorders the request and keeps every photo', async ({ page }) => {
    const bodies = await openScanner(page, () => ({ images_submitted: 2 }));
    await add(page, 2);
    await page.getByRole('button', { name: 'Use photo 2 as cover' }).click();
    await run(page).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    expect(bodies[0].file_url).toContain('mock-upload-2.jpg');
    expect(bodies[0].file_urls).toEqual([
      expect.stringContaining('mock-upload-2.jpg'),
      expect.stringContaining('mock-upload-1.jpg'),
    ]);
  });

  test('a service that does not report images_submitted is shown as cover-only', async ({
    page,
  }) => {
    await openScanner(page, () => ({}));
    await add(page, 3);
    await run(page).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    await expect(page.getByTestId('photo-scope-note')).toHaveText(
      'Only the cover photo was analysed. The other 2 photos are saved as extra views (not analysed).',
    );
  });

  test('more photos than the analysis limit: 6 sent, the rest named as not analysed', async ({
    page,
  }) => {
    const bodies = await openScanner(page, (b) => ({ images_submitted: b.file_urls.length }));
    await add(page, 8);
    await expect(page.getByTestId('photo-scope-note')).toContainText(
      '6 of 8) are sent with this scan',
    );
    await run(page).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    expect(bodies[0].file_urls).toHaveLength(6);
    await expect(page.getByTestId('photo-scope-note')).toHaveText(
      '6 photos were submitted together for one analysis as views of one location. The other 2 photos are saved as extra views (not analysed).',
    );
    await expect(page.getByTestId('photo-strip-tile')).toHaveCount(8);
  });

  test('a double activation sends one request', async ({ page }) => {
    const bodies = await openScanner(page, () => ({ images_submitted: 2 }));
    await add(page, 2);
    await run(page).dblclick();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    expect(bodies).toHaveLength(1);
  });

  test('a failed scan keeps every photo, and a retry is a new single request', async ({ page }) => {
    let calls = 0;
    const bodies = await openScanner(page, () =>
      ++calls === 1 ? 'fail' : { images_submitted: 2 },
    );
    await add(page, 2);
    await run(page).click();
    await expect(page.getByText('Scan failed').first()).toBeVisible();
    await expect(tiles(page)).toHaveCount(2);
    expect(bodies).toHaveLength(1);
    await run(page).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    expect(bodies).toHaveLength(2);
    expect(bodies[1].file_urls).toEqual(bodies[0].file_urls);
  });

  test('Scan another clears the analysis note', async ({ page }) => {
    await openScanner(page, () => ({ images_submitted: 2 }));
    await add(page, 2);
    await run(page).click();
    await expect(page.getByTestId('photo-scope-note')).toContainText('submitted together');
    await page.getByText('Enter coordinates manually').click();
    await page.getByPlaceholder('Latitude').fill('13.7563');
    await page.getByPlaceholder('Longitude').fill('100.5018');
    await page.getByRole('button', { name: /Catalog to atlas/i }).click();
    await expect(page.getByText('Cataloged to atlas', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: /Scan another/i }).click();
    await expect(page.getByTestId('photo-scope-note')).toHaveCount(0);
  });

  test('leaving mid-scan and scanning again: the late first reply never overwrites the new scan', async ({
    page,
  }) => {
    await openScanner(page, () => ({}));
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let n = 0;
    await page.route('**/functions/scanAd', async (route) => {
      const mine = ++n;
      if (mine === 1) await gate; // first scan answers late, after the user has moved on
      await route.fulfill({
        json: {
          detection: {
            is_advertising: true,
            brand_name: mine === 1 ? 'Stale Brand' : 'Fresh Brand',
            surface_type: 'billboard',
          },
          images_submitted: 1,
        },
      });
    });
    await add(page, 2);
    await run(page).click();
    await expect(page.getByText(/Analyzing image/i)).toBeVisible();

    // The user leaves (there is no cancel control) and comes back to a fresh page.
    const go = (p: string) =>
      page.evaluate((to) => {
        window.history.pushState({}, '', to);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, p);
    await go('/map');
    await expect(page.getByRole('heading', { name: /Ad Scanner/i })).toHaveCount(0);
    await go('/lab/scanner');
    await expect(page.getByRole('heading', { name: /Ad Scanner/i })).toBeVisible();
    await add(page, 1);
    await run(page).click();
    await expect(page.getByText('Fresh Brand').first()).toBeVisible();

    release(); // the abandoned first request now answers
    await page.waitForTimeout(500);
    await expect(page.getByText('Fresh Brand').first()).toBeVisible();
    await expect(page.getByText('Stale Brand')).toHaveCount(0);
    await expect(page.getByTestId('photo-strip-tile')).toHaveCount(1);
    await expect(page.getByTestId('photo-scope-note')).toHaveText('This photo was analysed.');
  });
});
