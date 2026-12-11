import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// SEO delivery regressions: the accurate-description copy, the plain
// "What is OOH Earth?" page, and the structured data the app injects.
// The worked example on that page must stay labelled as illustrative.

test.describe('SEO delivery', () => {
  test('/what-is-ooh-earth loads directly with accurate metadata and an illustrative example', async ({
    page,
  }) => {
    await mockBase44(page, { user: null });
    const res = await page.goto('/what-is-ooh-earth');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'What is OOH Earth?' })).toBeVisible();
    await expect(page).toHaveTitle(/What is OOH Earth\?/);
    const desc = await page.locator('meta[name="description"]').getAttribute('content');
    expect(desc).toContain('early, open-source app');
    expect(desc).not.toMatch(/every (corporate|billboard)/i);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    await expect(
      page.getByText(
        /an illustration of the kind of entry the app is built for, not a real record/i,
      ),
    ).toBeVisible();
  });

  test('home description makes no unsupported "every offense/billboard" claim', async ({
    page,
  }) => {
    await mockBase44(page, { user: null });
    await page.goto('/');
    for (const sel of [
      'meta[name="description"]',
      'meta[property="og:description"]',
      'meta[name="twitter:description"]',
    ]) {
      const c = await page.locator(sel).first().getAttribute('content');
      expect(c, sel).toBeTruthy();
      expect(c, sel).not.toMatch(/every (corporate|billboard)|reclaiming the visual commons/i);
    }
  });

  test('structured data does not advertise a /map?q= search the map does not implement', async ({
    page,
  }) => {
    await mockBase44(page, { user: null });
    await page.goto('/');
    // The runtime SEO provider injects the WebSite block; wait for it, not for network idle.
    await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();
    await expect
      .poll(async () =>
        (await page.locator('script[type="application/ld+json"]').allTextContents()).join(''),
      )
      .toContain('"WebSite"');
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(blocks.join('\n')).not.toMatch(/SearchAction|search_term_string/);
  });

  test('About no longer carries the unsourced "2%" statistic', async ({ page }) => {
    await mockBase44(page, { user: null });
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/only 2% of/i);
  });

  test('sitemap lists the new page', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain('https://oohearth.app/what-is-ooh-earth');
  });
});
