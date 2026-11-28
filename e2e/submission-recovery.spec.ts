import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// Draft recovery against the deployed submitOffline contract: a request is
// { entity_type, payload }; the reply is { ok, record } or an HTTP error. The deployed
// function does not promise that a repeated send is recognised, so nothing here repeats a
// send that the previous release would not have repeated.

async function setup(page: Page) {
  const db: MockDb = { user: null, locations: {}, locationPhotos: [] };
  await mockBase44(page, db);
  const calls: any[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/functions/submitOffline')) calls.push(request.postDataJSON());
  });
  return { db, calls };
}

const fail = (page: Page, status = 503) =>
  page.route('**/functions/submitOffline', (route) =>
    route.fulfill({ status, json: { error: 'mocked' } }),
  );

async function submitReport(page: Page, address = '900 Test Ave, Testville') {
  await page.goto('/report');
  await page.getByPlaceholder('Street, district, city').fill(address);
  await page.getByText('Enter coordinates manually').click();
  await page.getByPlaceholder('Latitude').fill('13.75');
  await page.getByPlaceholder('Longitude').fill('100.50');
  const submit = page.locator('button[type="submit"]');
  await submit.click();
  await submit.click();
  await submit.click();
  await expect(submit).toHaveText(/Transmit report/i);
  await submit.click();
}

const drafts = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<any[]>((resolve) => {
        const open = indexedDB.open('ooh_offline');
        open.onsuccess = () => {
          const all = open.result.transaction('captures').objectStore('captures').getAll();
          all.onsuccess = () => resolve(all.result);
        };
      }),
  );

// Rewrites every saved draft: `set` values replace fields, `drop` removes them.
async function rewrite(page: Page, set: object, drop: string[] = []) {
  await page.evaluate(
    ([set, drop]) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('ooh_offline');
        open.onsuccess = () => {
          const tx = open.result.transaction('captures', 'readwrite');
          const store = tx.objectStore('captures');
          const all = store.getAll();
          all.onsuccess = () => {
            for (const item of all.result) {
              Object.assign(item, set);
              for (const key of drop as string[]) delete item[key];
              store.put(item);
            }
          };
          tx.oncomplete = () => {
            window.dispatchEvent(new Event('ooh-queue-changed'));
            resolve();
          };
        };
      }),
    [set, drop] as const,
  );
}

const queue = (page: Page) => page.locator('[data-queue]');
const dialogOf = (page: Page) => page.getByRole('dialog', { name: 'Saved drafts' });
async function openDrafts(page: Page) {
  await queue(page)
    .getByRole('button', { name: /waiting to sync|could not sync/i })
    .first()
    .click();
  return dialogOf(page);
}
const online = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('online')));
const ids = (calls: any[]) => new Set(calls.map((c) => c.payload.client_operation_id));

test('success: one send in the deployed shape, no draft left', async ({ page }) => {
  const { calls } = await setup(page);
  await submitReport(page);
  await expect.poll(() => calls.length).toBe(1);
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
  expect(Object.keys(calls[0]).sort()).toEqual(['entity_type', 'payload']);
});

test('a failed send is kept and retried as before, with the same id', async ({ page }) => {
  const { calls } = await setup(page);
  await fail(page);
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  const dialog = await openDrafts(page);
  await expect(dialog.getByText(/delivery not confirmed/i)).toBeVisible();
  await page.unroute('**/functions/submitOffline');
  await dialog.getByRole('button', { name: 'Retry now' }).click();
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
  expect(ids(calls).size).toBe(1);
});

test('a send cut off by a reload is not repeated until the person asks', async ({ page }) => {
  const { calls } = await setup(page);
  await page.route('**/functions/submitOffline', () => new Promise(() => {}));
  await submitReport(page);
  await expect.poll(() => calls.length).toBe(1);
  await expect.poll(async () => (await drafts(page))[0]?.in_flight).toBe(true);
  await page.unroute('**/functions/submitOffline');
  await page.reload();
  await rewrite(page, { sending_since: 0 });
  await online(page);
  await page.waitForTimeout(1500);
  expect(calls).toHaveLength(1);
  const dialog = await openDrafts(page);
  await expect(dialog.getByText(/sending was interrupted/i)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Retry now' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Retry now' }).click();
  await page.waitForTimeout(1000);
  expect(calls).toHaveLength(1);
  page.once('dialog', (confirm) => confirm.dismiss());
  await dialog.getByRole('button', { name: 'Send again' }).click();
  await page.waitForTimeout(500);
  expect(calls).toHaveLength(1);
  page.once('dialog', (confirm) => confirm.accept());
  await dialog.getByRole('button', { name: 'Send again' }).click();
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
  expect(calls).toHaveLength(2);
  expect(ids(calls).size).toBe(1);
});

test('a refused report says so, is kept, is not retried, and can be tried again', async ({
  page,
}) => {
  const { calls } = await setup(page);
  await fail(page, 413);
  await submitReport(page);
  await expect(page.getByText(/nothing was saved there/i)).toBeVisible();
  await expect.poll(async () => (await drafts(page))[0]?.failure).toBe('rejected');
  await online(page);
  const dialog = await openDrafts(page);
  await dialog.getByRole('button', { name: 'Retry now' }).click();
  await page.waitForTimeout(1000);
  expect(calls).toHaveLength(1);
  await page.unroute('**/functions/submitOffline');
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
  expect(ids(calls).size).toBe(1);
});

test('a draft saved by an older version is held until the person sends it', async ({ page }) => {
  const { calls } = await setup(page);
  await fail(page);
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  await rewrite(page, {}, ['version', 'owner', 'attempted_at', 'in_flight', 'sending_since']);
  await page.unroute('**/functions/submitOffline');
  await page.reload();
  await online(page);
  await page.waitForTimeout(1500);
  expect(calls).toHaveLength(1);
  const dialog = await openDrafts(page);
  await expect(dialog.getByText(/may already have arrived/i)).toBeVisible();
  page.once('dialog', (confirm) => confirm.accept());
  await dialog.getByRole('button', { name: 'Send now' }).click();
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
});

// Mocked plain member: no role beyond "user".
const MEMBER = {
  id: 'member-1',
  email: 'member@example.test',
  full_name: 'Test Member',
  role: 'user',
};

test('a member draft is not sent or shown after sign-out', async ({ page }) => {
  const { db, calls } = await setup(page);
  db.user = MEMBER as any;
  await fail(page);
  await page.goto('/map?access_token=mock-member-token');
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  expect((await drafts(page))[0].owner).toBe(MEMBER.id);
  db.user = null;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const before = calls.length;
  await online(page);
  const dialog = await openDrafts(page);
  await expect(dialog.getByText('Saved by another account')).toBeVisible();
  await expect(dialog.getByText(/Test Ave/)).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Retry now' }).click();
  await page.waitForTimeout(1000);
  expect(calls).toHaveLength(before);
});

test('a session that ended without a reload is noticed before sending', async ({ page }) => {
  const { db, calls } = await setup(page);
  db.user = MEMBER as any;
  await fail(page);
  await page.goto('/map?access_token=mock-member-token');
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  db.user = null; // the server no longer recognises the session
  const before = calls.length;
  await online(page);
  await page.waitForTimeout(1500);
  expect(calls).toHaveLength(before);
  expect((await drafts(page))[0].owner).toBe(MEMBER.id);
});

test('unavailable storage is reported, and resubmitting keeps the id', async ({ page }) => {
  const { calls } = await setup(page);
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  await fail(page);
  await submitReport(page);
  await expect(page.getByText(/could not save a copy/i)).toBeVisible();
  await page.locator('button[type="submit"]').click();
  await expect.poll(() => calls.length).toBe(2);
  expect(ids(calls).size).toBe(1);
});

test('drafts are sent after a failed settings load once identity can be checked', async ({
  page,
}) => {
  const { calls } = await setup(page);
  let down = false;
  await page.route('**/public-settings/**', (route) =>
    down ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
  );
  let accept = false;
  await page.route('**/functions/submitOffline', (route) =>
    accept ? route.fallback() : route.fulfill({ status: 503, json: { error: 'mocked' } }),
  );
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  down = true;
  accept = true;
  await page.reload();
  const before = calls.length;
  await expect
    .poll(
      async () => {
        await online(page);
        return (await drafts(page)).length;
      },
      { timeout: 20_000 },
    )
    .toBe(0);
  expect(calls.length).toBeGreaterThan(before);
});

// Every visible header control, by position: the queue must not move or cover any of them.
const headerLayout = (page: Page) =>
  page.evaluate(() => {
    const header = document.querySelector('header')!;
    return {
      height: Math.round(header.getBoundingClientRect().height),
      controls: [...header.querySelectorAll('button, a[aria-label]')]
        .filter((el) => !el.closest('[data-queue]'))
        .map((el) => ({ el, box: el.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 0)
        .map(({ el, box }) => ({
          name: el.getAttribute('aria-label') || el.textContent!.trim().slice(0, 20),
          x: Math.round(box.x),
          y: Math.round(box.y),
          reachable: el.contains(
            document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2),
          ),
        })),
    };
  });

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1366, 768],
]) {
  test(`queued drafts leave the header usable at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await setup(page);
    await fail(page);
    await submitReport(page);
    await expect(page.getByText(/Queued offline/i)).toBeVisible();
    await expect(queue(page)).toBeVisible();
    // One pending and one failed draft: the widest state.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const open = indexedDB.open('ooh_offline');
          open.onsuccess = () => {
            const tx = open.result.transaction('captures', 'readwrite');
            const store = tx.objectStore('captures');
            const all = store.getAll();
            all.onsuccess = () => {
              const { id: _id, ...copy } = all.result[0];
              store.add({ ...copy, operation_id: 'second-draft', status: 'failed' });
            };
            tx.oncomplete = () => {
              window.dispatchEvent(new Event('ooh-queue-changed'));
              resolve();
            };
          };
        }),
    );
    await expect(queue(page).getByRole('button', { name: /could not sync/i })).toBeVisible();
    const populated = await headerLayout(page);
    for (const button of await queue(page).getByRole('button').all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
      expect(
        await button.evaluate((el) => {
          const b = el.getBoundingClientRect();
          return {
            tall: b.height >= 44,
            clipped: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
            hit: el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)),
          };
        }),
      ).toEqual({ tall: true, clipped: false, hit: true });
    }
    const trigger = queue(page).getByRole('button').first();
    await trigger.click();
    await expect(dialogOf(page).getByRole('button', { name: 'Discard' }).first()).toBeInViewport({
      ratio: 1,
    });
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    page.on('dialog', (confirm) => confirm.accept());
    await trigger.click();
    const discard = dialogOf(page).getByRole('button', { name: 'Discard' });
    await discard.first().click();
    await expect(discard).toHaveCount(1);
    await discard.click();
    await page.keyboard.press('Escape');
    await expect(queue(page)).toHaveCount(0);
    const empty = await headerLayout(page);
    expect(populated.height).toBe(empty.height);
    expect(populated.controls).toEqual(empty.controls);
  });
}
