import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// The "no photo" thumbnail is only 80x56 on map cards. When its labels were
// raised to 12px they printed over each other and over the type name.
const record = {
  id: 'loc-nophoto',
  title: 'No Photo Court',
  type: 'multi_use_court',
  address: '1 Test St',
  lat: 13.746,
  lng: 100.55,
  status: 'pending',
  access_key: 'none',
};

for (const [width, height] of [
  [320, 720],
  [390, 844],
  [1366, 768],
]) {
  test(`no-photo thumbnail parts fit their box without overlapping at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await mockBase44(page, {
      user: null,
      locations: { [record.id]: record },
      locationPhotos: [],
    });
    await page.goto('/map');

    // The desktop list and the phone sheet both render cards; measure the shown one.
    const thumb = page.getByTestId('thumb-placeholder').filter({ visible: true }).first();
    await expect(thumb).toBeVisible({ timeout: 15_000 });
    await expect(thumb).toContainText('No photo yet');

    const problems = await thumb.evaluate((box) => {
      const outer = box.getBoundingClientRect();
      const parts = [...box.children]
        .map((el) => ({ name: el.textContent || 'icon', r: el.getBoundingClientRect() }))
        // Screen-reader text is clipped to 1px and takes no visual space.
        .filter((p) => p.r.width > 1 && p.r.height > 1);
      const found: string[] = [];
      parts.forEach((a, i) => {
        if (
          a.r.left < outer.left - 1 ||
          a.r.right > outer.right + 1 ||
          a.r.top < outer.top - 1 ||
          a.r.bottom > outer.bottom + 1
        )
          found.push(`${a.name} leaves the box`);
        for (const b of parts.slice(i + 1)) {
          const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
          const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
          if (x > 1 && y > 1) found.push(`${a.name} overlaps ${b.name}`);
        }
      });
      return { found, count: parts.length };
    });

    expect(problems.count).toBeGreaterThan(0);
    expect(problems.found).toEqual([]);
  });
}
