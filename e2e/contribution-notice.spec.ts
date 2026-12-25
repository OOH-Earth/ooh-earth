import { test, expect, type Page } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// The pre-send notice must be visible, short, link to the real pages, and must not move the
// submit button out of reach. All network is mocked; nothing is submitted.

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1366, height: 768 },
];

async function open(page: Page) {
  await mockBase44(page, { user: null, locations: {} });
  await page.addInitScript(() => {
    localStorage.setItem('ooh-map-view', JSON.stringify('flat'));
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition: (_ok: unknown, fail: Function) => fail({ code: 1 }) },
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => Promise.reject(new Error('Camera unavailable')) },
    });
  });
  await page.goto('/map');
  await page.getByRole('button', { name: 'Capture photo', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /field capture/i });
  await expect(dialog.getByRole('textbox', { name: 'Latitude' })).toBeVisible();
  return dialog;
}

for (const vp of VIEWPORTS) {
  test(`quick capture shows the contribution notice at ${vp.width}x${vp.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(vp);
    const dialog = await open(page);
    const notice = dialog.getByTestId('contribution-notice');
    await notice.scrollIntoViewIfNeeded();
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('Only send photographs you took or may share');
    if (process.env.VITE_LEGAL_PREVIEW === 'on') {
      for (const href of ['/contributor-agreement', '/request-removal', '/privacy']) {
        await expect(notice.locator(`a[href="${href}"]`)).toHaveAttribute('target', '_blank');
      }
    } else {
      await expect(notice.locator('a[href="mailto:hello@ooh.earth"]')).toBeVisible();
      await expect(notice.locator('a[href^="/"]')).toHaveCount(0);
    }
    const submit = dialog.getByRole('button', { name: 'Transmit capture' });
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeVisible();
    // The notice sits above the button, not on top of it.
    const n = await notice.boundingBox();
    const b = await submit.boundingBox();
    expect(n && b && n.y + n.height <= b.y + 1).toBeTruthy();
  });
}
