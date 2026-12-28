import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

test.skip(
  process.env.VITE_LEGAL_PREVIEW !== 'on',
  'needs a preview build: VITE_LEGAL_PREVIEW=on npm run build',
);

// Legal pages: direct routes render, are labelled as drafts, keep one robots tag,
// link from the footer, and the removal request never claims to have sent anything.

const ROUTES: [string, string][] = [
  ['/privacy', 'Privacy'],
  ['/terms', 'Terms of use'],
  ['/contributor-agreement', 'Contributor agreement'],
  ['/request-removal', 'Request removal'],
];

for (const [path, h1] of ROUTES) {
  test(`${path} loads directly with a draft banner, one h1 and one robots tag`, async ({
    page,
  }) => {
    await mockBase44(page, { user: null, locations: {} });
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
    await expect(page.getByTestId('legal-draft-banner')).toContainText(
      'Draft for review — not effective terms',
    );
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    // No bracketed placeholders anywhere in the page text.
    expect(await page.locator('main').innerText()).not.toMatch(/\[[^\]]{2,60}\]/);
  });
}

test('footer links reach all four pages', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  for (const [path] of ROUTES) {
    await expect(page.locator(`footer a[href="${path}"]`)).toHaveCount(1);
  }
});

test('removal form validates, performs no writes and never says it was sent', async ({ page }) => {
  const writes: string[] = [];
  page.on('request', (r) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method())) writes.push(`${r.method()} ${r.url()}`);
  });
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/request-removal');
  await page.waitForLoadState('networkidle');
  const before = writes.length;

  await page.getByRole('button', { name: 'Open email draft' }).click();
  await expect(page.getByRole('alert')).toContainText('link or ID');
  await expect(page.getByTestId('removal-prepared')).toHaveCount(0);

  await page.getByLabel('Link or ID of the contribution').fill('https://oohearth.app/location/x');
  await page
    .evaluate(() => {
      // Block the external mail handler so the test page stays put.
      Object.defineProperty(window, 'location', { value: window.location, writable: false });
    })
    .catch(() => {});
  await page.getByRole('button', { name: 'Open email draft' }).click();
  const prepared = page.getByTestId('removal-prepared');
  await expect(prepared).toContainText('We have not received anything yet');
  await expect(page.getByText(/request (was )?(submitted|sent)/i)).toHaveCount(0);
  // The site makes its own background fieldNews call on every page; the form must add nothing else.
  expect(writes.slice(before).filter((w) => !/functions\/fieldNews/.test(w))).toEqual([]);
});

test('privacy anchor #removal exists', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/privacy#removal');
  await expect(page.locator('#removal')).toBeVisible();
});

test('sign-up links the policies and asks for no acceptance', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/register');
  const links = page.getByTestId('signup-policy-links');
  await expect(links.locator('a[href="/privacy"]')).toBeVisible();
  await expect(links.locator('a[href="/terms"]')).toBeVisible();
  await expect(links).not.toContainText(/agree|accept/i);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
});
