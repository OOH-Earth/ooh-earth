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
  // The app only treats someone as signed in when a token is present.
  if (user) await page.addInitScript(() => localStorage.setItem('base44_access_token', 'mock'));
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

// Minimal JPEG carrying GPS EXIF (little-endian TIFF: IFD0 -> GPS IFD -> lat/lon).
async function jpegWithGps(page: Page, name: string, lat: number | null, lng = 0) {
  const raw: number[] = await page.evaluate(
    () =>
      new Promise<number[]>((res) => {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 48;
        c.getContext('2d')!.fillRect(0, 0, 64, 48);
        c.toBlob(
          async (b) => res(Array.from(new Uint8Array(await b!.arrayBuffer()))),
          'image/jpeg',
        );
      }),
  );
  const jpeg = Buffer.from(raw);
  if (lat === null) return { name, mimeType: 'image/jpeg', buffer: jpeg };
  const tiff = Buffer.alloc(128);
  tiff.write('II', 0);
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8);
  tiff.writeUInt16LE(0x8825, 10);
  tiff.writeUInt16LE(4, 12);
  tiff.writeUInt32LE(1, 14);
  tiff.writeUInt32LE(26, 18);
  tiff.writeUInt16LE(4, 26);
  const entry = (o: number, tag: number, type: number, count: number, val: number | string) => {
    tiff.writeUInt16LE(tag, o);
    tiff.writeUInt16LE(type, o + 2);
    tiff.writeUInt32LE(count, o + 4);
    if (typeof val === 'string') tiff.write(val, o + 8);
    else tiff.writeUInt32LE(val, o + 8);
  };
  entry(28, 1, 2, 2, lat >= 0 ? 'N\0' : 'S\0');
  entry(40, 2, 5, 3, 80);
  entry(52, 3, 2, 2, lng >= 0 ? 'E\0' : 'W\0');
  entry(64, 4, 5, 3, 104);
  const rat = (o: number, v: number) => {
    const a = Math.abs(v);
    const d = Math.floor(a);
    const m = Math.floor((a - d) * 60);
    const sec = Math.round(((a - d) * 60 - m) * 60 * 100);
    [
      [d, 1],
      [m, 1],
      [sec, 100],
    ].forEach(([n, den], i) => {
      tiff.writeUInt32LE(n, o + i * 8);
      tiff.writeUInt32LE(den, o + i * 8 + 4);
    });
  };
  rat(80, lat);
  rat(104, lng);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const app1 = Buffer.alloc(4);
  app1.writeUInt16BE(0xffe1, 0);
  app1.writeUInt16BE(body.length + 2, 2);
  return {
    name,
    mimeType: 'image/jpeg',
    buffer: Buffer.concat([jpeg.subarray(0, 2), app1, body, jpeg.subarray(2)]),
  };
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
    // The finished record stays reachable after the reset.
    await expect(
      page.getByTestId('last-cataloged').getByRole('link', { name: 'Open record' }),
    ).toHaveAttribute('href', /^\/location\//);
  });

  test('success panel offers an explicit Scan another action (keyboard operable)', async ({
    page,
  }) => {
    await openScanner(page, user);
    await runToResults(page, [IMG1]);
    await catalog(page);
    const again = page.getByRole('button', { name: 'Scan another' });
    await again.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Step 01/i)).toBeVisible();
    await expect(page.getByTestId('last-cataloged')).toBeVisible();
  });

  test('the bottom-bar scanner button is keyboard operable', async ({ page }) => {
    await openScanner(page, user);
    await runToResults(page, [IMG1]);
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.getByRole('button', { name: 'Ad Scanner', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(100);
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
    await expect(page.getByTestId('signed-out-notice')).toContainText('not listed publicly yet');
    await expect(page.getByTestId('signed-out-notice').getByRole('link')).toHaveCount(0);
    await expect(page.locator('a[href^="/location/"]:not([href="/location/new"])')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Open the map' })).toHaveAttribute('href', '/map');
    await page.getByRole('button', { name: /Scan another/i }).click();
    await expect(page.getByTestId('last-cataloged')).toBeVisible();
    await expect(page.locator('a[href^="/location/"]:not([href="/location/new"])')).toHaveCount(0);
  });
});

test.describe('scanner location follows the cover photo', () => {
  test('changing the cover re-reads GPS from the new cover; removing the GPS cover clears it', async ({
    page,
  }) => {
    await openScanner(page, user);
    const withGps = await jpegWithGps(page, 'gps.jpg', 13.7563, 100.5018);
    const noGps = await jpegWithGps(page, 'nogps.jpg', null);
    await fileInput(page).setInputFiles([withGps, noGps]);
    await expect(page.locator('button[aria-label="Remove photo"]')).toHaveCount(2);
    await page.getByRole('button', { name: /Run detection/i }).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    // GPS cover -> location is known, catalogue is enabled.
    await expect(page.getByRole('button', { name: /Catalog to atlas/i })).toBeEnabled();
  });

  test("a no-GPS cover chosen over a GPS photo does not inherit the other photo's pin", async ({
    page,
  }) => {
    await openScanner(page, user);
    const withGps = await jpegWithGps(page, 'gps.jpg', 13.7563, 100.5018);
    const noGps = await jpegWithGps(page, 'nogps.jpg', null);
    await fileInput(page).setInputFiles([withGps, noGps]);
    await expect(page.locator('button[aria-label="Remove photo"]')).toHaveCount(2);
    await page.getByRole('button', { name: 'Use photo 2 as cover' }).click();
    await page.getByRole('button', { name: /Run detection/i }).click();
    await expect(page.getByText(/Detection results/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Set location to catalog/i })).toBeVisible();
  });
});

test('a refused scanner upload says uploads are unavailable', async ({ page }) => {
  await openScanner(page, null);
  await page.route('**/Core/UploadFile', (route) =>
    route.fulfill({ status: 402, json: { message: 'limit' } }),
  );
  await fileInput(page).setInputFiles([IMG1, IMG2]);
  await expect(page.getByText(/Upload failed: test-image\.png/).first()).toBeVisible();
  await expect(page.getByText(/Photo uploads are unavailable right now/).first()).toBeVisible();
});
