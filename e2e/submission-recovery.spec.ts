import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// A draft is saved on the device before the first send, so a reload, a lost response or a
// second tab reconciles one submission and does not start another.
// The backend here is a mock; the server guarantee is covered by the Deno coordinator tests.

async function setup(page: Page) {
  const db: MockDb = { user: null, locations: {}, locationPhotos: [] };
  await mockBase44(page, db);
  const calls: any[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/functions/submitOffline')) calls.push(request.postDataJSON());
  });
  return { db, calls };
}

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

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 640;

// On phones the queued badge is the only header control and opens the drafts.
const draftsTrigger = (page: Page) =>
  isPhone(page)
    ? page.getByRole('button', { name: /waiting to sync|could not sync/i }).first()
    : page.getByRole('button', { name: 'Drafts' });

async function retry(page: Page) {
  await page.getByRole('button', { name: /waiting to sync/i }).click();
  if (!isPhone(page)) return;
  const dialog = page.getByRole('dialog', { name: 'Saved drafts' });
  await dialog.getByRole('button', { name: 'Retry now' }).click();
  await expect(dialog.getByRole('button', { name: 'Sending…' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
}

test('success: one send, no draft left behind', async ({ page }) => {
  const { calls } = await setup(page);
  await submitReport(page);
  await expect(page.getByText(/Transmission received/i)).toBeVisible();
  expect(calls).toHaveLength(1);
  expect(calls[0].expected_owner).toBe('anonymous');
  expect(await drafts(page)).toEqual([]);
});

test('reload during a hung send: the same submission id is reused', async ({ page }) => {
  const { calls } = await setup(page);
  let hang = true;
  await page.route('**/functions/submitOffline', async (route) => {
    const body = route.request().postDataJSON();
    if (hang && !body.action) return; // never answers
    return route.fallback();
  });
  await submitReport(page);
  await expect.poll(async () => (await drafts(page))[0]?.attempted_at).toBeTruthy();
  const before = (await drafts(page))[0];
  hang = false;
  await page.reload();
  expect((await drafts(page))[0].operation_id).toBe(before.operation_id);
  // Age the in-flight marker instead of waiting out the window, then retry by hand.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('ooh_offline');
        open.onsuccess = () => {
          const tx = open.result.transaction('captures', 'readwrite');
          const store = tx.objectStore('captures');
          const all = store.getAll();
          all.onsuccess = () => store.put({ ...all.result[0], sending_since: 0 });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await retry(page);
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
  const sends = calls.filter((c) => !c.action);
  expect(sends).toHaveLength(2);
  expect(new Set(sends.map((c) => c.payload.client_operation_id)).size).toBe(1);
});

test('pending confirmation is kept and does not count as a failed attempt', async ({ page }) => {
  await setup(page);
  await page.route('**/functions/submitOffline', async (route) => {
    if (route.request().postDataJSON().action) return route.fallback();
    return route.fulfill({ status: 202, json: { ok: false, pending: true } });
  });
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  const badge = page.getByRole('button', { name: /waiting to sync/i });
  await retry(page);
  await expect(badge).toBeEnabled();
  expect((await drafts(page))[0].retries).toBe(0);
});

test('an unconfirmed delivery is only resent as new when the person asks', async ({ page }) => {
  const { calls } = await setup(page);
  let unconfirmed = false;
  await page.route('**/functions/submitOffline', async (route) => {
    if (route.request().postDataJSON().action) return route.fallback();
    if (!unconfirmed) return route.fulfill({ status: 503, json: { error: 'mocked' } });
    return route.fulfill({ json: { ok: false, unconfirmed: true } });
  });
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  unconfirmed = true;
  await retry(page);
  await expect.poll(async () => (await drafts(page))[0]?.failure).toBe('unconfirmed');
  const sends = () => calls.filter((c) => !c.action);
  const before = sends().length;
  await draftsTrigger(page).click();
  const dialog = page.getByRole('dialog', { name: 'Saved drafts' });
  await expect(dialog.getByText(/could not confirm this arrived/i)).toBeVisible();
  page.once('dialog', (confirm) => confirm.dismiss());
  await dialog.getByRole('button', { name: 'Send as new' }).click();
  expect(sends()).toHaveLength(before);
  unconfirmed = false;
  await page.unroute('**/functions/submitOffline');
  page.once('dialog', (confirm) => confirm.accept());
  await dialog.getByRole('button', { name: 'Send as new' }).click();
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
});

test('a draft can be discarded, and another account sees none of its content', async ({ page }) => {
  await setup(page);
  await page.route('**/functions/submitOffline', (route) =>
    route.fulfill({ status: 503, json: { error: 'mocked' } }),
  );
  await submitReport(page, 'Private Street 12');
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('ooh_offline');
        open.onsuccess = () => {
          const tx = open.result.transaction('captures', 'readwrite');
          const store = tx.objectStore('captures');
          const all = store.getAll();
          all.onsuccess = () => store.put({ ...all.result[0], owner: 'someone-else' });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await draftsTrigger(page).click();
  const dialog = page.getByRole('dialog', { name: 'Saved drafts' });
  await expect(dialog.getByText('Saved by another account')).toBeVisible();
  await expect(dialog.getByText(/Private Street/)).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Send now' })).toHaveCount(0);
  page.once('dialog', (confirm) => confirm.accept());
  await dialog.getByRole('button', { name: 'Discard' }).click();
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
});

test('unavailable storage and a failed send are reported, not hidden', async ({ page }) => {
  await setup(page);
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  await page.route('**/functions/submitOffline', (route) =>
    route.fulfill({ status: 503, json: { error: 'mocked' } }),
  );
  await submitReport(page);
  await expect(page.getByText(/could not save a copy/i)).toBeVisible();
});

test('without storage, sending the same report again keeps its identity', async ({ page }) => {
  const { calls } = await setup(page);
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  await page.route('**/functions/submitOffline', (route) =>
    route.fulfill({ status: 503, json: { error: 'mocked' } }),
  );
  await submitReport(page);
  await expect(page.getByText(/could not save a copy/i)).toBeVisible();
  await page.locator('button[type="submit"]').click();
  await expect.poll(() => calls.length).toBe(2);
  expect(calls[1].payload.client_operation_id).toBe(calls[0].payload.client_operation_id);
});

for (const status of [401, 429])
  test(`a queued ${status} refusal waits without using up retries`, async ({ page }) => {
    await setup(page);
    await page.route('**/functions/submitOffline', (route) =>
      route.fulfill({ status, json: { error: 'mocked' } }),
    );
    await submitReport(page);
    await expect(page.getByText(/Queued offline/i)).toBeVisible();
    await retry(page);
    await expect.poll(async () => (await drafts(page))[0].sending_since).toBeUndefined();
    expect((await drafts(page))[0]).toMatchObject({ retries: 0 });
    expect((await drafts(page))[0].status).toBeUndefined();
  });

test('a refused report is kept, says why, and can be tried again', async ({ page }) => {
  const { calls } = await setup(page);
  await page.route('**/functions/submitOffline', (route) =>
    route.fulfill({ status: 413, json: { error: 'mocked' } }),
  );
  await submitReport(page);
  await expect(page.getByText(/server refused/i)).toBeVisible();
  await expect.poll(async () => (await drafts(page))[0]?.failure).toBe('rejected');
  await draftsTrigger(page).click();
  const dialog = page.getByRole('dialog', { name: 'Saved drafts' });
  await expect(dialog.getByText(/server refused this report/i)).toBeVisible();
  await page.unroute('**/functions/submitOffline');
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
  expect(new Set(calls.map((c) => c.payload.client_operation_id)).size).toBe(1);
});

test('a manual retry that ends unconfirmed offers to send as new', async ({ page }) => {
  await setup(page);
  let unconfirmed = false;
  await page.route('**/functions/submitOffline', (route) =>
    unconfirmed
      ? route.fulfill({ json: { ok: false, unconfirmed: true } })
      : route.fulfill({ status: 503, json: { error: 'mocked' } }),
  );
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  // Automatic retries already used up, with no reason recorded.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('ooh_offline');
        open.onsuccess = () => {
          const tx = open.result.transaction('captures', 'readwrite');
          const store = tx.objectStore('captures');
          const all = store.getAll();
          all.onsuccess = () => store.put({ ...all.result[0], status: 'failed', retries: 5 });
          tx.oncomplete = () => {
            window.dispatchEvent(new Event('ooh-queue-changed'));
            resolve();
          };
        };
      }),
  );
  unconfirmed = true;
  await page.getByRole('button', { name: /could not sync/i }).click();
  const dialog = page.getByRole('dialog', { name: 'Saved drafts' });
  if (isPhone(page)) await dialog.getByRole('button', { name: 'Retry now' }).click();
  await expect.poll(async () => (await drafts(page))[0]?.failure).toBe('unconfirmed');
  if (!isPhone(page)) await draftsTrigger(page).click();
  await expect(dialog.getByRole('button', { name: 'Send as new' })).toBeVisible();
});

test('an attempted draft with no recorded author can still be sent as new', async ({ page }) => {
  const { calls } = await setup(page);
  await page.route('**/functions/submitOffline', (route) =>
    route.fulfill({ status: 503, json: { error: 'mocked' } }),
  );
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('ooh_offline');
        open.onsuccess = () => {
          const tx = open.result.transaction('captures', 'readwrite');
          const store = tx.objectStore('captures');
          const all = store.getAll();
          all.onsuccess = () => store.put({ ...all.result[0], owner: null, sending_since: 0 });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.unroute('**/functions/submitOffline');
  await page.reload();
  await draftsTrigger(page).click();
  const dialog = page.getByRole('dialog', { name: 'Saved drafts' });
  page.once('dialog', (confirm) => confirm.accept());
  await dialog.getByRole('button', { name: 'Send as new' }).click();
  await expect.poll(async () => (await drafts(page)).length).toBe(0);
  expect(new Set(calls.map((c) => c.payload.client_operation_id)).size).toBe(2);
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
        await page.evaluate(() => window.dispatchEvent(new Event('online')));
        return (await drafts(page)).length;
      },
      { timeout: 20_000 },
    )
    .toBe(0);
  expect(calls.length).toBeGreaterThan(before);
});

// Mocked plain member: no role beyond "user".
const MEMBER = {
  id: 'member-1',
  email: 'member@example.test',
  full_name: 'Test Member',
  role: 'user',
};

test('a plain member keeps their own draft, and it is not sent after sign-out', async ({
  page,
}) => {
  const { db, calls } = await setup(page);
  db.user = MEMBER as any;
  await page.route('**/functions/submitOffline', (route) =>
    route.fulfill({ status: 503, json: { error: 'mocked' } }),
  );
  await page.goto('/map?access_token=mock-member-token');
  await submitReport(page);
  await expect(page.getByText(/Queued offline/i)).toBeVisible();
  expect((await drafts(page))[0].owner).toBe(MEMBER.id);
  expect(calls[0].expected_owner).toBe(MEMBER.id);

  db.user = null;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const before = calls.length;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await draftsTrigger(page).click();
  const dialog = page.getByRole('dialog', { name: 'Saved drafts' });
  await expect(dialog.getByText('Saved by another account')).toBeVisible();
  await expect(dialog.getByText(/Test Ave/)).toHaveCount(0);
  expect(calls).toHaveLength(before);
  expect((await drafts(page))[0].owner).toBe(MEMBER.id);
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
    await page.route('**/functions/submitOffline', (route) =>
      route.fulfill({ status: 503, json: { error: 'mocked' } }),
    );
    await submitReport(page);
    await expect(page.getByText(/Queued offline/i)).toBeVisible();
    const queue = page.locator('[data-queue]');
    await expect(queue).toBeVisible();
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
    await expect(queue.getByRole('button', { name: /could not sync/i })).toBeVisible();
    await expect(queue.getByRole('button', { name: /waiting to sync/i })).toBeVisible();

    const populated = await headerLayout(page);
    for (const button of await queue.getByRole('button').all()) {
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
    const trigger = draftsTrigger(page);
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Saved drafts' });
    await expect(dialog.getByRole('button', { name: 'Discard' }).first()).toBeInViewport({
      ratio: 1,
    });
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();

    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const open = indexedDB.open('ooh_offline');
          open.onsuccess = () => {
            const tx = open.result.transaction('captures', 'readwrite');
            tx.objectStore('captures').clear();
            tx.oncomplete = () => {
              window.dispatchEvent(new Event('ooh-queue-changed'));
              resolve();
            };
          };
        }),
    );
    await expect(queue).toHaveCount(0);
    const empty = await headerLayout(page);
    expect(populated.height).toBe(empty.height);
    expect(populated.controls).toEqual(empty.controls);
  });
}
