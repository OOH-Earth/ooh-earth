import { test, expect } from '@playwright/test';
import { ADMIN_USER, mockBase44 } from './fixtures/mockBase44';

test.describe('Operative Profile readable type controls', () => {
  test('all text-size presets preserve essential content and page width', async ({ page }) => {
    await mockBase44(page, { user: ADMIN_USER, locations: {} });
    await page.goto('/operative?access_token=mock-admin-token');
    await expect(page.getByRole('heading', { name: 'Mission Board' })).toBeVisible({
      timeout: 20_000,
    });

    // Phones: text size lives in the menu as inline preset buttons (no popover).
    const phone = (page.viewportSize()?.width ?? 1280) < 640;
    const setPreset = async (index: number, name: string) => {
      await page.getByRole('button', { name: 'Open menu' }).click();
      await page.getByRole('button', { name: `Text size ${name}` }).click();
      await page.keyboard.press('Escape');
    };
    if (!phone) await page.getByRole('button', { name: 'Adjust text size' }).click();
    const presets = [
      { label: 'A−', size: '90%', name: 'Small' },
      { label: 'A', size: '100%', name: 'Default' },
      { label: 'A+', size: '115%', name: 'Large' },
      { label: 'A++', size: '130%', name: 'X-Large' },
    ];

    for (const [index, preset] of presets.entries()) {
      if (phone) await setPreset(index, preset.name);
      else await page.getByRole('dialog').getByRole('button').nth(index).click({ force: true });
      expect(
        Number(
          await page
            .locator('html')
            .evaluate((element) => getComputedStyle(element).fontSize.replace('px', '')),
        ),
      ).toBeCloseTo(Number.parseInt(preset.size, 10) * 0.16, 5);
      await expect(page.getByRole('heading', { name: 'Mission Board' })).toBeVisible();
      await expect(page.getByText('Field contributions')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      if (!phone)
        await page.getByRole('button', { name: 'Adjust text size' }).click({ force: true });
    }

    if (phone) await setPreset(1, 'Default');
    else await page.getByRole('button', { name: 'Reset' }).click();
    expect(
      await page.locator('html').evaluate((element) => getComputedStyle(element).fontSize),
    ).toBe('16px');
  });
});
