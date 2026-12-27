import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// Nothing shows the project is community funded (payments are paused, there is no fiscal host), so
// no public surface may say so.
const CLAIM = /community[- ]funded|community funds|every pound/i;

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

test('no shipped source claims community funding', () => {
  for (const file of [...files('src'), 'index.html', 'public/manifest.json']) {
    expect(readFileSync(file, 'utf8'), file).not.toMatch(CLAIM);
  }
});

for (const path of ['/', '/support', '/about']) {
  test(`${path} renders and describes itself without a funding claim`, async ({ page }) => {
    await mockBase44(page, { user: null, locations: {} });
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText(CLAIM);
    await expect(page.locator('meta[name="description"]')).not.toHaveAttribute('content', CLAIM);
  });
}
