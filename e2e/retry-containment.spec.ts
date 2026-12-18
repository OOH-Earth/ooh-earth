import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// The deployed submitOffline does not recognise a repeated send. Once delivery is unknown,
// nothing may send that report again unless the person confirms it.

async function setup(page: Page, db: MockDb = { user: null, locations: {}, locationPhotos: [] }) {
  await mockBase44(page, db);
  const calls: any[] = [];
  const created: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/functions/submitOffline')) calls.push(request.postDataJSON());
  });
  return { db, calls, created };
}

// The server writes the record, then the reply is lost.
async function loseReplyAfterCreate(page: Page, created: string[], status?: number) {
  await page.route('**/functions/submitOffline', async (route) => {
    created.push(route.request().postDataJSON().payload.client_operation_id);
    if (status) return route.fulfill({ status, json: { error: 'mocked' } });
    return route.abort('connectionreset');
  });
}

async function fillReport(page: Page) {
  await page.goto('/report');
  await page.getByPlaceholder('Street, district, city').fill('900 Test Ave, Testville');
  await page.getByText('Enter coordinates manually').click();
  await page.getByPlaceholder('Latitude').fill('13.75');
  await page.getByPlaceholder('Longitude').fill('100.50');
  const submit = page.locator('button[type="submit"]');
  await submit.click();
  await submit.click();
  await submit.click();
  await expect(submit).toHaveText(/Transmit report/i);
  return submit;
}

async function submitAndLose(page: Page) {
  await (await fillReport(page)).click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
}

const rows = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<any[]>((resolve) => {
        const open = indexedDB.open('ooh_drafts');
        open.onsuccess = () => {
          const all = open.result.transaction('captures').objectStore('captures').getAll();
          all.onsuccess = () => resolve(all.result);
        };
      }),
  );

// Edits the saved draft the way an earlier version, or a crash, would have left it.
const patchDraft = (page: Page, drop: string[], set: object = {}) =>
  page.evaluate(
    ([drop, set]) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('ooh_drafts');
        open.onsuccess = () => {
          const tx = open.result.transaction('captures', 'readwrite');
          const store = tx.objectStore('captures');
          const all = store.getAll();
          all.onsuccess = () => {
            const row = { ...all.result[0], ...(set as object) };
            for (const key of drop as string[]) delete row[key];
            store.put(row);
          };
          tx.oncomplete = () => resolve();
        };
      }),
    [drop, set] as const,
  );

const queue = (page: Page) => page.locator('[data-queue]');
async function openDrafts(page: Page) {
  await queue(page).getByRole('button').first().click();
  return page.getByRole('dialog', { name: 'Saved drafts' });
}

// Every automatic trigger the app has: the online event and the 30 second timer.
async function everyAutomaticTrigger(page: Page) {
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.clock.fastForward(31_000);
    await page.waitForTimeout(300);
  }
}

for (const failure of ['a lost reply', 500, 503, 504, 429, 401] as const)
  test(`${failure} after the write is never resent automatically`, async ({ page }) => {
    await page.clock.install();
    const { calls, created } = await setup(page);
    await loseReplyAfterCreate(page, created, typeof failure === 'number' ? failure : undefined);
    await submitAndLose(page);
    await everyAutomaticTrigger(page);
    await page.reload();
    await everyAutomaticTrigger(page);
    expect(calls).toHaveLength(1);
    expect(created).toHaveLength(1);
    const [draft] = await rows(page);
    expect(draft.operation_id).toBe(created[0]);
    expect(draft).toMatchObject({ delivery_unknown: true, status: 'failed' });
  });

test('going offline and back does not resend it', async ({ page, context }) => {
  const { calls, created } = await setup(page);
  await loseReplyAfterCreate(page, created);
  await submitAndLose(page);
  await context.setOffline(true);
  await context.setOffline(false);
  await page.waitForTimeout(1500);
  expect(calls).toHaveLength(1);
});

test('the person sees what happened and must confirm a resend', async ({ page }) => {
  const { calls, created } = await setup(page);
  await loseReplyAfterCreate(page, created);
  await submitAndLose(page);
  const dialog = await openDrafts(page);
  await expect(dialog.getByText('Delivery not confirmed', { exact: true })).toBeVisible();
  await expect(dialog.getByText(/may create a second report/i)).toBeVisible();
  await expect(dialog.getByRole('button', { name: /retry now|send waiting/i })).toHaveCount(0);
  let asked = '';
  page.once('dialog', (confirm) => {
    asked = confirm.message();
    void confirm.dismiss();
  });
  await dialog.getByRole('button', { name: 'Send again' }).click();
  await page.waitForTimeout(500);
  expect(asked).toMatch(/there will be two reports/i);
  expect(calls).toHaveLength(1);
  page.once('dialog', (confirm) => confirm.accept());
  await dialog.getByRole('button', { name: 'Send again' }).click();
  await expect(dialog.getByRole('status')).toHaveText(/delivery not confirmed/i);
  expect(calls).toHaveLength(2);
  expect(new Set(created).size).toBe(1);
});

test('two tabs confirming the same draft send it once', async ({ page, context }) => {
  const { calls, created, db } = await setup(page);
  await loseReplyAfterCreate(page, created);
  await submitAndLose(page);
  const other = await context.newPage();
  const second = await setup(other, db);
  await loseReplyAfterCreate(other, created);
  // The second tab's 30 second refresh must not run: its view has to stay as it was.
  await other.clock.install();
  await other.goto('/map');
  const a = await openDrafts(page);
  const b = await openDrafts(other);
  // Opening the drafts re-checks identity and reloads the list; let that finish first.
  await expect(b.getByRole('button', { name: 'Send again' })).toBeVisible();
  await other.waitForTimeout(3000);
  // The first tab sends. The second still shows the draft as it was before that.
  page.once('dialog', (confirm) => confirm.accept());
  await a.getByRole('button', { name: 'Send again' }).click();
  await expect(a.getByRole('status')).toHaveText(/delivery not confirmed/i);
  other.once('dialog', (confirm) => confirm.accept());
  await b.getByRole('button', { name: 'Send again' }).click();
  await expect(b.getByRole('status')).toHaveText(/this draft or the signed-in account changed/i);
  expect(calls.length + second.calls.length).toBe(2);
});

test('after an account change it is neither sent nor copyable', async ({ page }) => {
  const MEMBER = { id: 'member-1', email: 'm@example.test', full_name: 'M', role: 'user' };
  const { db, calls, created } = await setup(page);
  db.user = MEMBER as any;
  await loseReplyAfterCreate(page, created);
  await page.goto('/map?access_token=mock-member-token');
  await submitAndLose(page);
  db.user = null;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const dialog = await openDrafts(page);
  await expect(dialog.getByText('Saved under an account')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /send|try again|copy/i })).toHaveCount(0);
  expect(calls).toHaveLength(1);
});

test('a report that was never attempted is still sent once, then held if unknown', async ({
  page,
  context,
}) => {
  await page.clock.install();
  const { calls, created } = await setup(page);
  await loseReplyAfterCreate(page, created);
  const submit = await fillReport(page);
  await context.setOffline(true);
  await submit.click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  expect(calls).toHaveLength(0);
  await context.setOffline(false);
  await expect.poll(() => calls.length).toBe(1);
  await everyAutomaticTrigger(page);
  expect(calls).toHaveLength(1);
});

test('drafts the previous release would have retried are held', async ({ page }) => {
  await page.clock.install();
  const { calls } = await setup(page);
  await page.goto('/map');
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('ooh_drafts', 3);
        open.onupgradeneeded = () => {
          const store = open.result.createObjectStore('captures', {
            keyPath: 'id',
            autoIncrement: true,
          });
          store.createIndex('operation_id', 'operation_id', { unique: true });
        };
        open.onsuccess = () => {
          const tx = open.result.transaction('captures', 'readwrite');
          const base = { entityType: 'Location', version: 2, owner: 'anonymous', retries: 2 };
          for (const [id, extra] of [
            ['prior-unknown', { delivery_unknown: true, attempted_at: 1 }],
            ['prior-attempted', { attempted_at: 1 }],
            ['prior-cut-off', { in_flight: true, sending_since: 0 }],
          ] as const)
            tx.objectStore('captures').add({
              ...base,
              ...extra,
              created: 1,
              operation_id: id,
              payload: { client_operation_id: id, title: id, lat: 1, lng: 2 },
            });
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.reload();
  await everyAutomaticTrigger(page);
  expect(calls).toHaveLength(0);
  expect(await rows(page)).toHaveLength(3);
});

test('resending an interrupted draft never forgets that it may have arrived', async ({ page }) => {
  const { calls, created } = await setup(page);
  await loseReplyAfterCreate(page, created);
  await submitAndLose(page);
  await patchDraft(page, ['delivery_unknown', 'status'], { in_flight: true, sending_since: 0 });
  await page.unroute('**/functions/submitOffline');
  await page.route('**/functions/submitOffline', (route) =>
    route.fulfill({ status: 400, json: { error: 'mocked' } }),
  );
  await page.reload();
  const dialog = await openDrafts(page);
  page.once('dialog', (confirm) => confirm.accept());
  await dialog.getByRole('button', { name: 'Send again' }).click();
  await expect(dialog.getByText(/an earlier one may have arrived/i)).toBeVisible();
  let asked = '';
  page.once('dialog', (confirm) => {
    asked = confirm.message();
    void confirm.dismiss();
  });
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await page.waitForTimeout(500);
  expect(asked).toMatch(/there will be two reports/i);
  expect(calls).toHaveLength(2);
});

test('held drafts can be acted on once identity can be checked again', async ({ page }) => {
  const { calls, created } = await setup(page);
  await loseReplyAfterCreate(page, created);
  await submitAndLose(page);
  let down = true;
  await page.route('**/public-settings/**', (route) =>
    down ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
  );
  await page.reload();
  await expect(queue(page)).toBeVisible({ timeout: 30_000 });
  down = false;
  const dialog = await openDrafts(page);
  await expect(dialog.getByRole('button', { name: 'Send again' })).toBeVisible();
  expect(calls).toHaveLength(1);
});

test('an unsaved unconfirmed attempt is still asked about after going offline', async ({
  page,
  context,
}) => {
  const { calls, created } = await setup(page);
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  await loseReplyAfterCreate(page, created);
  const submit = await fillReport(page);
  await submit.click();
  await expect(page.getByText(/delivery not confirmed, and this device/i)).toBeVisible();
  const questions: string[] = [];
  page.on('dialog', (confirm) => {
    questions.push(confirm.message());
    void (questions.length === 1 ? confirm.accept() : confirm.dismiss());
  });
  await context.setOffline(true);
  await submit.click();
  await expect(page.getByText(/not sent, and this device/i)).toBeVisible();
  await context.setOffline(false);
  await submit.click();
  await expect(page.getByText(/delivery of an earlier report is not confirmed/i)).toBeVisible();
  expect(questions).toHaveLength(2);
  expect(calls).toHaveLength(1);
});

test('a confirmed resubmission saved offline is not sent later by itself', async ({
  page,
  context,
}) => {
  await page.clock.install();
  const { calls, created } = await setup(page);
  await loseReplyAfterCreate(page, created);
  const submit = await fillReport(page);
  // Storage fails for the first attempt only.
  await page.evaluate(() => {
    const open = indexedDB.open.bind(indexedDB);
    (window as any).__restore = () => (indexedDB.open = open);
    indexedDB.open = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  await submit.click();
  await expect(page.getByText(/delivery not confirmed, and this device/i)).toBeVisible();
  await page.evaluate(() => (window as any).__restore());
  await context.setOffline(true);
  page.once('dialog', (confirm) => confirm.accept());
  await submit.click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  await context.setOffline(false);
  await everyAutomaticTrigger(page);
  expect(calls).toHaveLength(1);
  expect((await rows(page))[0]).toMatchObject({ delivery_unknown: true, status: 'failed' });
});

test('unmarked drafts from the previous release are stored so it cannot resend them', async ({
  page,
}) => {
  const { calls, created } = await setup(page);
  await loseReplyAfterCreate(page, created);
  await submitAndLose(page);
  await patchDraft(page, ['status']);
  await page.reload();
  await expect.poll(async () => (await rows(page))[0]?.status).toBe('failed');
  expect(calls).toHaveLength(1);
});

test('details can be copied or read, and the draft discarded', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { calls, created } = await setup(page);
  await loseReplyAfterCreate(page, created);
  await submitAndLose(page);
  const dialog = await openDrafts(page);
  await dialog.getByRole('button', { name: 'Copy details' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Details copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(text)).toMatchObject({ client_operation_id: created[0], lat: 13.75 });
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
  });
  await dialog.getByRole('button', { name: 'Copy details' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Report details' })).toHaveValue(
    new RegExp(created[0]),
  );
  page.once('dialog', (confirm) => confirm.accept());
  await dialog.getByRole('button', { name: 'Discard' }).click();
  await expect.poll(async () => (await rows(page)).length).toBe(0);
  expect(calls).toHaveLength(1);
});
