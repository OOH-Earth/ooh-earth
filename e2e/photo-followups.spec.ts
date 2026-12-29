import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// Follow-ups to the photo wording: which extra photo failed, a photo link mentioned only when a
// photo was uploaded, and no record link for someone who cannot open it. Uploads are mocked.

const dir = path.dirname(fileURLToPath(import.meta.url));
const bytes = fs.readFileSync(path.join(dir, 'fixtures', 'test-image.png'));
const photo = (name: string) => ({ name, mimeType: 'image/png', buffer: bytes });

async function transmit(page: Page, extras: string[], signedIn = false) {
  await page.goto(signedIn ? '/report?access_token=mock-token' : '/report');
  if (extras.length)
    await page.locator('input[type="file"][multiple]').setInputFiles(extras.map(photo));
  await page.getByPlaceholder('Street, district, city').fill('900 Test Ave, Testville');
  await page.getByText('Enter coordinates manually').click();
  await page.getByPlaceholder('Latitude').fill('13.75');
  await page.getByPlaceholder('Longitude').fill('100.50');
  const submit = page.locator('button[type="submit"]');
  await submit.click();
  await submit.click();
  await submit.click();
  await expect(submit).toHaveText(/Transmit report/i);
  await submit.click();
  await expect(page.getByText(/Transmission received/i)).toBeVisible({ timeout: 15_000 });
}

test('a refused extra photo is identified, kept for retry, and the rest attach', async ({
  page,
}) => {
  const db: MockDb = { user: null, locations: {} };
  await mockBase44(page, db);
  let refuse = true;
  await page.route('**/Core/UploadFile', (route) =>
    refuse && route.request().postDataBuffer()?.includes('second-shot')
      ? route.fulfill({ status: 402, json: { message: 'limit' } })
      : route.fallback(),
  );
  await transmit(page, ['first-shot.png', 'second-shot.png']);

  const failures = page.getByTestId('photo-failures').getByRole('listitem');
  await expect(failures).toHaveCount(1);
  await expect(failures).toContainText('Additional photo 2 (second-shot.png)');
  await expect(failures).toContainText('Photo uploads are unavailable right now');
  await expect(page.getByText(/uploaded photo’s link/)).toBeVisible();

  refuse = false;
  await page.getByRole('button', { name: 'Retry failed photos' }).click();
  await expect(page.getByTestId('photo-failures')).toHaveCount(0);
});

test('no photo link is mentioned when no photo was uploaded', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.route('**/Core/UploadFile', (route) =>
    route.fulfill({ status: 402, json: { message: 'limit' } }),
  );
  await transmit(page, ['only-shot.png']);
  await expect(page.getByTestId('photo-failures')).toBeVisible();
  await expect(page.getByText(/photo’s link/)).toHaveCount(0);
});

test('a signed-out sender gets no record link and no promise of later ownership', async ({
  page,
}) => {
  await mockBase44(page, { user: null, locations: {} });
  await transmit(page, []);
  await expect(page.getByText(/Signing in later does not make it yours/)).toBeVisible();
  await expect(page.getByRole('link', { name: /View your report/ })).toHaveCount(0);
  await expect(
    page.locator('a[href^="/location/"]:not([href="/location/new"]), a[href*="highlight="]'),
  ).toHaveCount(0);
  await expect(page.getByRole('link', { name: /View on map/ }).last()).toHaveAttribute(
    'href',
    '/map',
  );
});

test('a signed-in sender keeps the link to their report', async ({ page }) => {
  await mockBase44(page, {
    user: { id: 'u1', email: 'a@example.test', role: 'user' },
    locations: {},
  });
  await transmit(page, [], true);
  await expect(page.getByRole('link', { name: /View your report/ })).toBeVisible();
  await expect(page.getByText(/signed out/)).toHaveCount(0);
});
