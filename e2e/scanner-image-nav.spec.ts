import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Regressions for David's three scanner reports (/lab/scanner):
//  1. the photo vanished once analysis started / after cataloguing
//  2. the bottom-bar "Ad Scanner" button did nothing when already on the page
//  3. several selected images looked like only the first was analysed
// Contract kept: the cover photo is the single analysed image; the others are
// extra views saved as LocationPhoto rows. The UI must say so, never drop files
// silently, and never claim multi-image analysis.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMG1 = path.join(__dirname, 'fixtures', 'test-image.png');
const IMG2 = path.join(__dirname, 'fixtures', 'test-image-2.png');

test.use({ viewport: { width: 390, height: 844 } });

async function openScanner(page: Page, user: unknown) {
  // Registered first: Playwright runs the most recently added route first, so the
  // LabPrototype handler below must come after the generic mock to take precedence.
  await mockBase44(page, { user } as never);
  await page.route('**/entities/LabPrototype*', (route) => {
    const q = new URL(route.request().url()).searchParams.get('q') || '';
    return route.fulfill({
      json: q.includes('/lab/scanner')
        ? [{ id: 'lab-scanner', path: '/lab/scanner', access: 'public' }]
        : [],
    });
  });
  await page.goto('/lab/scanner');
  await expect(page.getByRole('heading', { name: /Ad Scanner/i })).toBeVisible({
    timeout: 15_000,
  });
}

const fileInput = (page: Page) =>
  page.getByRole('button', { name: 'Upload images' }).locator('input[type="file"]');

async function runToResults(page: Page, files: string[]) {
  await fileInput(page).setInputFiles(files);
  await expect(page.locator('button[aria-label="Remove photo"]')).toHaveCount(files.length);
  await page.getByRole('button', { name: /Run detection/i }).click();
  await expect(page.getByText(/Detection results/i)).toBeVisible();
}

async function catalog(page: Page) {
  await page.getByText('Enter coordinates manually').click();
  await page.getByPlaceholder('Latitude').fill('13.7563');
  await page.getByPlaceholder('Longitude').fill('100.5018');
  await page.getByRole('button', { name: /Catalog to atlas/i }).click();
  await expect(page.getByText('Cataloged to atlas', { exact: true }).first()).toBeVisible();
}

const user = { id: 'u1', email: 'm@example.test', role: 'user', full_name: 'M' };

test.describe('scanner photos stay visible after analysis starts', () => {
  test('results and success panels still show every selected photo', async ({ page }) => {
    await openScanner(page, user);
    await runToResults(page, [IMG1, IMG2]);
    const tiles = page.getByTestId('photo-strip-tile');
    await expect(tiles).toHaveCount(2);
    await expect(page.getByText('Cover', { exact: true })).toHaveCount(1);
    await catalog(page);
    await expect(tiles).toHaveCount(2);
  });

  test('the page says only the cover is analysed and the rest are extra views', async ({
    page,
  }) => {
    await openScanner(page, user);
    await fileInput(page).setInputFiles([IMG1, IMG2]);
    await expect(page.locator('button[aria-label="Remove photo"]')).toHaveCount(2);
    await expect(page.getByTestId('photo-scope-note')).toContainText(
      'Only the cover photo is analysed',
    );
  });
});

test.describe('scanner multi-image honesty', () => {
  test('over-limit selection reports skipped files instead of silently truncating', async ({
    page,
  }) => {
    await openScanner(page, user);
    await fileInput(page).setInputFiles(
      Array.from({ length: 11 }, (_, i) => (i % 2 ? IMG2 : IMG1)),
    );
    await expect(page.getByText(/2 files were not added/i).first()).toBeVisible();
    await expect(page.locator('button[aria-label="Remove photo"]')).toHaveCount(9);
  });

  test('"Set cover" changes which photo is analysed', async ({ page }) => {
    await openScanner(page, user);
    const scanned: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/functions/scanAd')) scanned.push(r.postData() || '');
    });
    await fileInput(page).setInputFiles([IMG1, IMG2]);
    await expect(page.locator('button[aria-label="Remove photo"]')).toHaveCount(2);
    await page.getByRole('button', { name: 'Use photo 2 as cover' }).click();
    await page.getByRole('button', { name: /Run detection/i }).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    expect(scanned).toHaveLength(1);
    expect(scanned[0]).toContain('mock-upload-2.jpg');
    expect(scanned[0]).not.toContain('mock-upload-1.jpg');
  });
});

test.describe('scanner bottom-bar button on the scanner page', () => {
  test('after a finished scan, tapping it starts a fresh scan', async ({ page }) => {
    await openScanner(page, user);
    await runToResults(page, [IMG1]);
    await catalog(page);
    await page.getByRole('button', { name: 'Ad Scanner', exact: true }).click();
    await expect(page.getByText(/Step 01/i)).toBeVisible();
    await expect(page.getByText(/Detection results/i)).toHaveCount(0);
  });

  test('mid-scan, tapping it keeps work in progress and scrolls to top', async ({ page }) => {
    await openScanner(page, user);
    await runToResults(page, [IMG1]);
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.getByRole('button', { name: 'Ad Scanner', exact: true }).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(100);
  });
});

test.describe('signed-out guidance', () => {
  test('success panel explains pending records and links to sign-in', async ({ page }) => {
    await openScanner(page, null);
    await runToResults(page, [IMG1]);
    await catalog(page);
    await expect(page.getByTestId('signed-out-notice')).toContainText('sign in');
    await expect(
      page.getByTestId('signed-out-notice').getByRole('link', { name: 'Sign in' }),
    ).toHaveAttribute('href', /^\/login\?returnTo=%2Flocation%2F/);
  });
});
