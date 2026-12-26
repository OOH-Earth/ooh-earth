import { test, expect } from '@playwright/test';
import { mockBase44 } from './fixtures/mockBase44';

// The saved-drafts panel is a Radix dialog: Escape must close it and return focus to the
// control that opened it. Guards that behaviour (it does not change any app code).
test('Escape closes the saved-drafts dialog and returns focus to its trigger', async ({ page }) => {
  await mockBase44(page, { user: null, locations: {} });
  await page.goto('/about');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible({ timeout: 30_000 });
  // One local held draft (delivery not confirmed); nothing is sent anywhere.
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((res) => {
      const r = indexedDB.open('ooh_drafts', 3);
      r.onsuccess = () => res(r.result);
    });
    const op = `esc-${Date.now()}`;
    await new Promise<void>((res) => {
      const tx = db.transaction('captures', 'readwrite');
      tx.objectStore('captures').add({
        payload: { title: 'Escape test', client_operation_id: op },
        operation_id: op,
        entityType: 'Location',
        created: Date.now() - 600_000,
        retries: 0,
        version: 2,
        owner: 'anonymous',
        attempted_at: Date.now() - 500_000,
        delivery_unknown: true,
        status: 'failed',
      });
      tx.oncomplete = () => res();
    });
  });
  await page.reload();
  const trigger = page.getByRole('button', { name: /needs attention/ });
  await trigger.click({ timeout: 30_000 });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
