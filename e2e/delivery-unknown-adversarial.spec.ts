import { test, expect, type Page } from '@playwright/test';
import { mockBase44, type MockDb } from './fixtures/mockBase44';

// Adversarial, fully mocked checks for what happens when delivery is unknown. The mocked
// server is the worst case the deployed submitOffline can be: it NEVER recognises a repeated
// send (every request that reaches it creates a record). Nothing here touches a real backend.
// A client guard cannot make this atomic; these tests only show what the CLIENT itself sends.

type Server = { records: any[]; requests: any[]; mode: 'ok' | 'lost' | 'hang' | 'refuse' };

async function setup(
  page: Page,
  user: object | null = null,
  server: Server = { records: [], requests: [], mode: 'ok' },
) {
  const db: MockDb = { user: user as any, locations: {}, locationPhotos: [] };
  await mockBase44(page, db);
  await page.route('**/functions/submitOffline', async (route) => {
    const body = route.request().postDataJSON();
    server.requests.push(body);
    if (server.mode === 'hang') return; // reply never comes
    if (server.mode === 'refuse') return route.fulfill({ status: 413, json: { error: 'mocked' } });
    // 'ok' and 'lost' both create a record; 'lost' drops the reply.
    server.records.push({ id: `rec-${server.records.length + 1}`, ...body.payload });
    if (server.mode === 'lost') return route.fulfill({ status: 504, json: { error: 'timeout' } });
    return route.fulfill({
      json: { ok: true, record: server.records[server.records.length - 1] },
    });
  });
  return { db, server };
}

async function fillReport(page: Page, address = '901 Adversarial Ave, Testville') {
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
  return submit;
}

const drafts = (page: Page) =>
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

async function rewrite(page: Page, set: object) {
  await page.evaluate(
    (set) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('ooh_drafts');
        open.onsuccess = () => {
          const tx = open.result.transaction('captures', 'readwrite');
          const store = tx.objectStore('captures');
          const all = store.getAll();
          all.onsuccess = () => {
            for (const item of all.result) store.put({ ...item, ...set });
          };
          tx.oncomplete = () => {
            window.dispatchEvent(new Event('ooh-queue-changed'));
            resolve();
          };
        };
      }),
    set,
  );
}

const online = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('online')));
const queue = (page: Page) => page.locator('[data-queue]');
async function openDrafts(page: Page) {
  await queue(page)
    .getByRole('button', { name: /waiting|sync|attention|not confirmed|could not/i })
    .first()
    .click();
  return page.getByRole('dialog', { name: 'Saved drafts' });
}
const resendButton = (dialog: ReturnType<Page['getByRole']>) =>
  dialog.getByRole('button', { name: /retry now|send again|send now/i }).first();

test('lost reply: the write arrived, the app is told nothing, and it is never resent by itself', async ({
  page,
}) => {
  const { server } = await setup(page);
  server.mode = 'lost';
  const submit = await fillReport(page);
  await submit.click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  expect(server.records).toHaveLength(1);
  // Everything that normally triggers a sync: coming online, repeatedly, and time passing.
  server.mode = 'ok';
  for (let i = 0; i < 3; i++) {
    await online(page);
    await page.waitForTimeout(500);
  }
  expect(server.requests).toHaveLength(1);
  expect(server.records).toHaveLength(1);
  expect(await drafts(page)).toHaveLength(1); // draft preserved
});

test('lost reply: the draft says delivery is not confirmed and does not promise an automatic resend', async ({
  page,
}) => {
  const { server } = await setup(page);
  server.mode = 'lost';
  const submit = await fillReport(page);
  await submit.click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  const dialog = await openDrafts(page);
  await expect(dialog.getByText(/delivery not confirmed/i)).toBeVisible();
  await expect(dialog.getByText(/will be sent again/i)).toHaveCount(0);
});

test('a resend of an unconfirmed draft needs an explicit confirmation, and declining sends nothing', async ({
  page,
}) => {
  const { server } = await setup(page);
  server.mode = 'lost';
  const submit = await fillReport(page);
  await submit.click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  server.mode = 'ok';
  // Held as the manual case on every version: stopped, delivery unknown.
  await rewrite(page, { status: 'failed', delivery_unknown: true, in_flight: undefined });
  const dialog = await openDrafts(page);
  let asked = 0;
  page.on('dialog', (d) => {
    asked++;
    void d.dismiss();
  });
  await resendButton(dialog).click();
  await page.waitForTimeout(1200);
  expect(asked).toBeGreaterThan(0);
  expect(server.requests).toHaveLength(1);
  expect(server.records).toHaveLength(1);
});

test('crash/reload mid-submit: a cut-off send is not repeated by the reloaded app', async ({
  page,
}) => {
  const { server } = await setup(page);
  server.mode = 'hang';
  const submit = await fillReport(page);
  await submit.click();
  await expect.poll(() => server.requests.length).toBe(1);
  await expect.poll(async () => (await drafts(page))[0]?.in_flight).toBe(true);
  server.mode = 'ok';
  await page.reload();
  // Long enough that the cut-off mark has expired, the case an automatic retry would resend.
  await rewrite(page, { sending_since: 0 });
  await online(page);
  await page.waitForTimeout(1500);
  expect(server.requests).toHaveLength(1);
  expect(await drafts(page)).toHaveLength(1);
});

test('concurrent double activation of Transmit sends one request', async ({ page }) => {
  const { server } = await setup(page);
  const submit = await fillReport(page);
  await submit.dblclick();
  await page.waitForTimeout(1200);
  expect(server.requests).toHaveLength(1);
  expect(server.records).toHaveLength(1);
});

test('stale reads: two tabs holding the same never-sent draft send it once', async ({
  page,
  context,
}) => {
  const { server } = await setup(page);
  const second = await context.newPage();
  await setup(second, null, server);
  await second.goto('/report');
  const submit = await fillReport(page);
  await context.setOffline(true);
  await submit.click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  const [draft] = await drafts(page);
  expect(draft.attempted_at).toBeUndefined(); // never attempted
  await context.setOffline(false);
  await Promise.all([online(page), online(second)]);
  await page.waitForTimeout(2500);
  expect(server.records).toHaveLength(1);
});

test('items queued by an older client that already retried are held, not resent', async ({
  page,
}) => {
  const { server } = await setup(page);
  server.mode = 'lost';
  const submit = await fillReport(page);
  await submit.click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  // The shape the PREVIOUS release leaves: pending (not failed), retries counted, attempt
  // remembered, nothing in flight. That release resends it by itself on the next sync.
  await rewrite(page, {
    status: undefined,
    failure: undefined,
    in_flight: undefined,
    sending_since: undefined,
    retries: 2,
    delivery_unknown: true,
  });
  server.mode = 'ok';
  await online(page);
  await page.waitForTimeout(1500);
  expect(server.requests).toHaveLength(1);
  expect(server.records).toHaveLength(1);
});

const A = { id: 'user-a', email: 'a@example.test', full_name: 'User A', role: 'user' };
const B = { id: 'user-b', email: 'b@example.test', full_name: 'User B', role: 'user' };

test('user switch on one device: user A draft is neither sent nor shown to user B', async ({
  page,
}) => {
  const { db, server } = await setup(page, A);
  server.mode = 'lost';
  await page.goto('/map?access_token=mock-a');
  const submit = await fillReport(page, '777 Private Of A Street');
  await submit.click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  expect((await drafts(page))[0].owner).toBe(A.id);
  server.mode = 'ok';
  db.user = B as any;
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await online(page);
  const dialog = await openDrafts(page);
  await expect(dialog.getByText(/Private Of A/)).toHaveCount(0);
  await resendButton(dialog)
    .click({ timeout: 2000 })
    .catch(() => {});
  page.on('dialog', (d) => void d.accept());
  await page.waitForTimeout(1500);
  expect(server.requests).toHaveLength(1);
  expect(server.records).toHaveLength(1);
  expect((await drafts(page))[0].owner).toBe(A.id);
});

test('the same report submitted afresh after an unconfirmed one asks first; declining sends nothing', async ({
  page,
}) => {
  const { server } = await setup(page);
  server.mode = 'lost';
  let submit = await fillReport(page);
  await submit.click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  expect(server.records).toHaveLength(1);
  server.mode = 'ok';
  // A fresh form with identical content: a new operation id, so only the content can tell.
  submit = await fillReport(page);
  let asked = 0;
  page.on('dialog', (d) => {
    asked++;
    void d.dismiss();
  });
  await submit.click();
  await page.waitForTimeout(1200);
  expect(asked).toBeGreaterThan(0);
  expect(server.requests).toHaveLength(1);
  expect(server.records).toHaveLength(1);
});
