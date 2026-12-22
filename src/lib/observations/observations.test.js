import test from 'node:test';
import assert from 'node:assert/strict';
import { sandboxEnabled } from './config.js';
import {
  gridCell,
  derivePublicCell,
  resolvePublicPosition,
  validateCoordinates,
  POSITION_POLICY,
} from './location.js';
import {
  createMockBackend,
  ObservationError,
  looksLikeCoordinates,
  toPublicProjection,
} from './mockBackend.js';
import { normaliseAiSuggestion, mockSuggestWildlife, AI_LABEL } from './aiDraft.js';
import { screenPollutionText, neutraliseAiPollutionText, NEUTRAL_FALLBACK } from './neutralText.js';
import { photosReducer, initialPhotos, photosSubmittable, photoSummary } from './photoState.js';
import { createDraftStore } from './draftStore.js';
import {
  MAX_NOTE_CHARS,
  MAX_PHOTOS,
  MAX_DRAFTS_PER_OWNER,
  MAX_OBSERVATIONS_PER_USER_PENDING,
} from './limits.js';

const EXACT = { lat: 51.50735, lng: -0.12776 };
const alice = { userId: 'alice', role: 'user' };
const bob = { userId: 'bob', role: 'user' };
const mod = { userId: 'mod1', role: 'moderator' };
const photo = (n = 1) => ({ id: `p${n}`, name: `p${n}.jpg`, size: 1000 + n });
let opN = 0;
const base = (over = {}) => ({
  client_operation_id: `op-${++opN}`,
  category: 'birds',
  note: 'Seen near the water.',
  photos: [photo()],
  position: EXACT,
  publication_permission: 'display',
  ...over,
});
const code = (fn) => {
  try {
    fn();
  } catch (e) {
    assert.ok(e instanceof ObservationError, `expected ObservationError, got ${e}`);
    return e.code;
  }
  assert.fail('expected an error');
};

test('sandbox flag fails closed: only the exact value "on" enables it', () => {
  assert.equal(sandboxEnabled({}), false);
  assert.equal(sandboxEnabled({ VITE_SANDBOX_WILDLIFE_POLLUTION: '' }), false);
  assert.equal(sandboxEnabled({ VITE_SANDBOX_WILDLIFE_POLLUTION: 'true' }), false);
  assert.equal(sandboxEnabled({ VITE_SANDBOX_WILDLIFE_POLLUTION: '1' }), false);
  assert.equal(sandboxEnabled({ VITE_SANDBOX_WILDLIFE_POLLUTION: 'on' }), true);
  assert.equal(sandboxEnabled({ VITE_SANDBOX_WILDLIFE_POLLUTION: 'ON' }), false); // exact match only
  assert.equal(sandboxEnabled(), false); // no env at all (node)
});

test('coordinates are validated', () => {
  assert.equal(validateCoordinates('51.5', '-0.1').ok, true);
  for (const [a, b] of [
    ['', ''],
    ['x', 1],
    [91, 0],
    [0, 181],
    [NaN, 0],
    [null, null],
    [undefined, 3],
  ])
    assert.equal(validateCoordinates(a, b).ok, false, `${a},${b}`);
});

test('grid cell: every point in a cell yields the same centre; centre is not the exact point', () => {
  const a = gridCell(51.50735, -0.12776, 0.01);
  const b = gridCell(51.5099, -0.1211, 0.01); // same 0.01 degree cell
  assert.deepEqual(a, b);
  assert.notEqual(a.lat, 51.50735);
  assert.ok(a.uncertainty_m > 400 && a.uncertainty_m < 1000, `uncertainty ${a.uncertainty_m}`);
  const far = gridCell(51.6, -0.3, 0.01);
  assert.notEqual(far.cell_id, a.cell_id);
  assert.throws(() => gridCell(1, 1, 0));
});

test('wildlife is hidden-only: no approximate option exists until a cell size is approved', () => {
  assert.equal(POSITION_POLICY.wildlife.cellDeg, null);
  assert.equal(resolvePublicPosition('wildlife', 'approximate'), 'hidden');
  assert.equal(resolvePublicPosition('wildlife', undefined), 'hidden');
  assert.equal(resolvePublicPosition('wildlife', 'exact'), 'hidden');
  assert.equal(derivePublicCell('wildlife', 'approximate', EXACT.lat, EXACT.lng), null);
  assert.equal(resolvePublicPosition('pollution', 'exact'), 'approximate'); // no exact option for anything
});

test('sensitive coordinates never appear in any public output (wildlife)', () => {
  const be = createMockBackend();
  const rec = be.submit(alice, 'wildlife', base({ requested_position: 'approximate' }));
  be.moderate(mod, rec.id, 'approved');
  const pub = be.listPublic('wildlife');
  assert.equal(pub.length, 1);
  const json = JSON.stringify(pub);
  for (const needle of [
    '51.5073',
    '51.507',
    '0.12776',
    '0.1277',
    'lat',
    'lng',
    'alice',
    'client_operation_id',
    'created_by',
  ])
    assert.ok(!json.includes(needle), `public output leaked ${needle}: ${json}`);
  assert.equal(pub[0].public_position, 'hidden');
  assert.equal(pub[0].public_cell, null);
  const owner = JSON.stringify(be.listMine(alice, 'wildlife'));
  assert.ok(
    !owner.includes('51.5073') && !owner.includes('0.12776'),
    'owner view must not carry exact coordinates',
  );
});

test('pollution public position is a coarse cell centre, never the exact point', () => {
  const be = createMockBackend();
  const rec = be.submit(
    alice,
    'pollution',
    base({ category: 'litter', requested_position: 'approximate' }),
  );
  be.moderate(mod, rec.id, 'approved');
  const [pub] = be.listPublic('pollution');
  assert.equal(pub.public_position, 'approximate');
  assert.notEqual(pub.public_cell.lat, EXACT.lat);
  assert.ok(pub.public_cell.uncertainty_m > 0);
  assert.ok(!JSON.stringify(pub).includes('51.50735'));
  const hidden = be.submit(
    alice,
    'pollution',
    base({ category: 'litter', requested_position: 'hidden' }),
  );
  be.moderate(mod, hidden.id, 'approved');
  assert.equal(be.listPublic('pollution').find((r) => r.id === hidden.id).public_cell, null);
});

test('exact location is readable by its creator and moderators only', () => {
  const be = createMockBackend();
  const rec = be.submit(alice, 'wildlife', base());
  assert.deepEqual(be.getPrivateLocation(alice, rec.id), EXACT);
  assert.deepEqual(be.getPrivateLocation(mod, rec.id), EXACT);
  assert.equal(
    code(() => be.getPrivateLocation(bob, rec.id)),
    'forbidden',
  );
  assert.equal(
    code(() => be.getPrivateLocation(null, rec.id)),
    'auth_required',
  );
  assert.equal(
    code(() => be.getPrivateLocation(alice, 'nope')),
    'not_found',
  );
});

test('coordinates typed into a note are withheld from the public projection', () => {
  assert.equal(looksLikeCoordinates('seen at 51.50735, -0.12776 by the gate'), true);
  assert.equal(looksLikeCoordinates('///filled.count.soap'), true);
  assert.equal(looksLikeCoordinates('Two birds near the lake at 6.30 pm'), false);
  const be = createMockBackend();
  const rec = be.submit(alice, 'wildlife', base({ note: 'nest at 51.50735, -0.12776' }));
  be.moderate(mod, rec.id, 'approved');
  const [pub] = be.listPublic('wildlife');
  assert.equal(pub.note, '');
  assert.equal(pub.note_withheld, true);
  assert.ok(!JSON.stringify(pub).includes('51.50735'));
});

test('new records are pending; privileged fields in the payload are ignored', () => {
  const be = createMockBackend();
  const rec = be.submit(
    alice,
    'wildlife',
    base({
      status: 'approved',
      public_position: 'approximate',
      requested_position: 'approximate',
      public_cell: { lat: EXACT.lat, lng: EXACT.lng },
      created_by_id: 'bob',
      media_review: 'ok',
    }),
  );
  assert.equal(rec.status, 'pending');
  assert.equal(rec.public_position, 'hidden');
  assert.equal(rec.public_cell, null);
  assert.equal(be.listPublic('wildlife').length, 0); // pending is never public
  assert.equal(be.listMine(alice, 'wildlife').length, 1);
  assert.equal(be.listMine(bob, 'wildlife').length, 0); // created_by_id came from the session, not the payload
});

test('only moderators decide status; creators cannot change anything privileged', () => {
  const be = createMockBackend();
  const rec = be.submit(alice, 'wildlife', base());
  assert.equal(
    code(() => be.moderate(alice, rec.id, 'approved')),
    'forbidden',
  );
  assert.equal(
    code(() => be.moderate(bob, rec.id, 'approved')),
    'forbidden',
  );
  assert.equal(
    code(() => be.moderate(mod, rec.id, 'verified')),
    'invalid_decision',
  );
  assert.equal(
    code(() => be.update(alice, rec.id, { status: 'approved' })),
    'forbidden_field',
  );
  assert.equal(
    code(() => be.update(alice, rec.id, { public_position: 'approximate' })),
    'forbidden_field',
  );
  assert.equal(
    code(() => be.update(bob, rec.id, { note: 'x' })),
    'forbidden',
  );
  assert.equal(be.update(alice, rec.id, { note: 'edited' }).note, 'edited');
  be.moderate(mod, rec.id, 'approved');
  assert.equal(
    code(() => be.update(alice, rec.id, { note: 'again' })),
    'not_editable',
  );
  assert.equal(be.listPublic('wildlife').length, 1);
  be.moderate(mod, rec.id, 'removed');
  assert.equal(be.listPublic('wildlife').length, 0);
});

test('approved but "keep private" is not public', () => {
  const be = createMockBackend();
  const rec = be.submit(alice, 'wildlife', base({ publication_permission: 'private' }));
  be.moderate(mod, rec.id, 'approved');
  assert.equal(be.listPublic('wildlife').length, 0);
});

test('anonymous callers cannot submit, list their own, or delete', () => {
  const be = createMockBackend();
  assert.equal(
    code(() => be.submit(null, 'wildlife', base())),
    'auth_required',
  );
  assert.equal(
    code(() => be.submit({ userId: '' }, 'wildlife', base())),
    'auth_required',
  );
  assert.equal(
    code(() => be.listMine(undefined, 'wildlife')),
    'auth_required',
  );
  assert.equal(
    code(() => be.deleteMyData(null)),
    'auth_required',
  );
});

test('input limits are enforced by the service, not only by the form', () => {
  const be = createMockBackend();
  const ok = (over) => be.submit(alice, 'wildlife', base(over));
  assert.equal(
    code(() => ok({ note: 'x'.repeat(MAX_NOTE_CHARS + 1) })),
    'note_too_long',
  );
  assert.equal(ok({ note: 'x'.repeat(MAX_NOTE_CHARS) }).note.length, MAX_NOTE_CHARS);
  assert.equal(
    code(() => ok({ photos: [] })),
    'photo_required',
  );
  assert.equal(
    code(() => ok({ photos: undefined })),
    'photo_required',
  );
  assert.equal(
    code(() => ok({ photos: Array.from({ length: MAX_PHOTOS + 1 }, (_, i) => photo(i)) })),
    'too_many_photos',
  );
  assert.equal(
    ok({ photos: Array.from({ length: MAX_PHOTOS }, (_, i) => photo(i)) }).photo_count,
    MAX_PHOTOS,
  );
  assert.equal(
    code(() => ok({ photos: [{ id: 'a', name: 'a.jpg', size: 16 * 1024 * 1024 }] })),
    'invalid_photo',
  );
  assert.equal(
    code(() => ok({ photos: [{ id: 'a', name: 'a.jpg', size: 0 }] })),
    'invalid_photo',
  );
  assert.equal(
    code(() => ok({ category: 'dragons' })),
    'invalid_category',
  );
  assert.equal(
    code(() => ok({ category: 'litter' })),
    'invalid_category',
  ); // pollution category on wildlife
  assert.equal(
    code(() => ok({ position: { lat: 200, lng: 0 } })),
    'invalid_position',
  );
  assert.equal(
    code(() => ok({ position: undefined })),
    'invalid_position',
  );
  assert.equal(
    code(() => ok({ client_operation_id: '' })),
    'invalid_operation_id',
  );
  assert.equal(
    code(() => ok({ client_operation_id: 'x'.repeat(81) })),
    'invalid_operation_id',
  );
  assert.equal(
    code(() => ok({ publication_permission: 'public-domain' })),
    'invalid_permission',
  );
  assert.equal(
    code(() => ok({ observed_at: new Date(Date.now() + 3 * 86_400_000).toISOString() })),
    'invalid_observed_at',
  );
  assert.equal(
    code(() => ok({ observed_at: 'not a date' })),
    'invalid_observed_at',
  );
  assert.equal(
    code(() => be.submit(alice, 'birds', base())),
    'invalid_domain',
  );
});

test('a user cannot hold more than the pending cap', () => {
  const be = createMockBackend();
  for (let i = 0; i < MAX_OBSERVATIONS_PER_USER_PENDING; i++) be.submit(alice, 'wildlife', base());
  assert.equal(
    code(() => be.submit(alice, 'wildlife', base())),
    'too_many_pending',
  );
  assert.ok(be.submit(bob, 'wildlife', base())); // per-user, not global
});

test('submitting the same operation again returns the same record (per user)', () => {
  const be = createMockBackend();
  const p = base({ client_operation_id: 'same-op' });
  const a = be.submit(alice, 'wildlife', p);
  const again = be.submit(alice, 'wildlife', p);
  assert.equal(a.id, again.id);
  assert.equal(be.listMine(alice, 'wildlife').length, 1);
  const other = be.submit(bob, 'wildlife', p); // same op id, different account: its own record
  assert.notEqual(other.id, a.id);
});

test('a failed submit creates nothing and the next attempt can succeed', () => {
  const be = createMockBackend();
  be.failNext('submit', 'server_error');
  assert.equal(
    code(() => be.submit(alice, 'wildlife', base())),
    'server_error',
  );
  assert.equal(be.listMine(alice, 'wildlife').length, 0);
  assert.equal(be._privateCount(), 0);
  assert.ok(be.submit(alice, 'wildlife', base()));
  be.failNext('listPublic', 'network');
  assert.equal(
    code(() => be.listPublic('wildlife')),
    'network',
  );
  assert.deepEqual(be.listPublic('wildlife'), []);
});

test('AI draft is separate from the contributor entry and needs an explicit review', () => {
  const be = createMockBackend();
  const ai = mockSuggestWildlife({ photoId: 'p0' });
  assert.equal(
    code(() => be.submit(alice, 'wildlife', base({ ai }))),
    'review_required',
  );
  assert.equal(
    code(() => be.submit(alice, 'wildlife', base({ ai, contributor_reviewed: 'yes' }))),
    'review_required',
  );
  const rec = be.submit(
    alice,
    'wildlife',
    base({ ai, contributor_reviewed: true, category: 'mammals' }),
  );
  assert.equal(rec.category, 'mammals'); // contributor's group is never overwritten by the AI group
  assert.equal(rec.ai_suggestion.label, AI_LABEL);
  assert.equal(rec.contributor_reviewed, true);
  be.moderate(mod, rec.id, 'approved');
  const [pub] = be.listPublic('wildlife');
  assert.equal(pub.ai_assisted, true);
  assert.equal(pub.ai_label, AI_LABEL);
  assert.ok(!('ai_suggestion' in pub), 'raw suggestion fields are not published');
});

test('AI output is schema-validated and clamped', () => {
  const s = normaliseAiSuggestion('wildlife', {
    outcome: 'definitely-a-rare-owl',
    group: 'dragons',
    possible_names: ['a', 'b', 'c', 'd', 5, '', 'x'.repeat(500)],
    draft_text: 'y'.repeat(5000),
    secret: 'drop me',
    source: 'evil',
  });
  assert.equal(s.outcome, 'uncertain');
  assert.equal(s.group, null);
  assert.equal(s.possible_names.length, 3);
  assert.ok(s.draft_text.length <= MAX_NOTE_CHARS);
  assert.ok(!('secret' in s));
  assert.equal(s.source, 'unknown');
  assert.equal(normaliseAiSuggestion('wildlife', null).outcome, 'uncertain');
  assert.deepEqual(
    normaliseAiSuggestion('pollution', { possible_names: ['Heron'] }).possible_names,
    [],
  );
  assert.throws(() => mockSuggestWildlife({}));
});

test('pollution wording stays neutral: no toxicity, cause or blame', () => {
  for (const t of [
    'This is toxic waste',
    'caused by the factory next door',
    'illegal dumping by Acme',
    'looks like sewage',
    'it is poisonous',
  ])
    assert.equal(screenPollutionText(t).flagged, true, t);
  for (const t of ['Some items are visible next to a path.', 'A bag on the ground.'])
    assert.equal(screenPollutionText(t).flagged, false, t);
  assert.equal(
    neutraliseAiPollutionText('This oil spill was caused by BigCo').text,
    NEUTRAL_FALLBACK,
  );
  assert.equal(neutraliseAiPollutionText('').text, NEUTRAL_FALLBACK);
  assert.equal(neutraliseAiPollutionText('Items near a path.').replaced, false);
  const ai = normaliseAiSuggestion('pollution', {
    outcome: 'suggested',
    draft_text: 'Toxic chemicals dumped by a company',
  });
  assert.equal(ai.draft_text, NEUTRAL_FALLBACK);
  assert.equal(ai.neutralised, true);
  const be = createMockBackend();
  assert.equal(
    be.submit(alice, 'pollution', base({ category: 'litter', note: 'looks toxic' })).wording_review,
    true,
  );
  assert.equal(
    be.submit(alice, 'pollution', base({ category: 'litter', note: 'a bag by the path' }))
      .wording_review,
    false,
  );
});

test('multi-photo state: limits, duplicates, failures, retry, AI photo choice', () => {
  const file = (n, size = 1000) => ({ id: `f${n}`, name: `f${n}.jpg`, size, lastModified: n });
  let s = photosReducer(initialPhotos, {
    type: 'add',
    files: Array.from({ length: 12 }, (_, i) => file(i)),
  });
  assert.equal(s.items.length, MAX_PHOTOS);
  assert.match(s.notice, /up to 9/);
  s = photosReducer(initialPhotos, { type: 'add', files: [file(1), file(1)] });
  assert.equal(s.items.length, 1);
  assert.match(s.notice, /already added/);
  s = photosReducer(initialPhotos, { type: 'add', files: [file(1, 16 * 1024 * 1024)] });
  assert.equal(s.items[0].status, 'failed');
  assert.equal(photosSubmittable(s), false);

  s = photosReducer(initialPhotos, { type: 'add', files: [file(1), file(2), file(3)] });
  assert.equal(photosSubmittable(s), false); // still queued
  s = photosReducer(s, { type: 'processing', id: 'f1' });
  s = photosReducer(s, { type: 'ready', id: 'f1', previewUrl: 'blob:1' });
  s = photosReducer(s, { type: 'ready', id: 'f2' });
  s = photosReducer(s, { type: 'failed', id: 'f3', error: 'HEIC not supported' });
  assert.deepEqual(photoSummary(s), { queued: 0, processing: 0, ready: 2, failed: 1, total: 3 });
  assert.equal(photosSubmittable(s), false); // an unresolved failure blocks submit
  s = photosReducer(s, { type: 'chooseAiPhoto', id: 'f3' });
  assert.equal(s.aiPhotoId, null); // a failed photo cannot be sent to a model
  s = photosReducer(s, { type: 'chooseAiPhoto', id: 'f1' });
  s = photosReducer(s, { type: 'chooseAiPhoto', id: 'f2' });
  assert.equal(s.aiPhotoId, 'f2'); // exactly one
  s = photosReducer(s, { type: 'remove', id: 'f2' });
  assert.equal(s.aiPhotoId, null);
  s = photosReducer(s, { type: 'remove', id: 'f3' });
  assert.equal(photosSubmittable(s), true);
  s = photosReducer(s, { type: 'retry', id: 'f1' });
  assert.equal(photosSubmittable(s), false);
  assert.deepEqual(photosReducer(s, { type: 'reset' }), initialPhotos);
});

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    _m: m,
  };
}
const draft = (id, over = {}) => ({
  id,
  domain: 'wildlife',
  client_operation_id: `op-${id}`,
  note: 'hello',
  ...over,
});

test('drafts are isolated by owner and cannot be overwritten across accounts', () => {
  const store = createDraftStore(memoryStorage());
  assert.equal(store.save('alice', draft('d1')).ok, true);
  assert.equal(store.list('alice').length, 1);
  assert.deepEqual(store.list('bob'), []);
  assert.deepEqual(store.list(''), []); // signed out
  assert.deepEqual(store.list(null), []);
  assert.equal(store.get('bob', 'd1'), null);
  assert.equal(store.save('bob', draft('d1', { note: 'hijack' })).error, 'forbidden');
  assert.equal(store.get('alice', 'd1').note, 'hello');
  assert.equal(store.remove('bob', 'd1').ok, true); // no-op for a foreign id
  assert.equal(store.list('alice').length, 1);
  assert.equal(store.save('', draft('d2')).error, 'auth_required');
  store.purgeOwner('alice');
  assert.equal(store.list('alice').length, 0);
});

test('drafts keep only whitelisted fields and survive corrupt or failing storage', () => {
  const st = memoryStorage();
  const store = createDraftStore(st);
  store.save(
    'alice',
    draft('d1', { status: 'approved', public_position: 'approximate', created_by_id: 'bob' }),
  );
  const saved = store.get('alice', 'd1');
  assert.ok(!('status' in saved) && !('public_position' in saved) && !('created_by_id' in saved));
  assert.equal(saved.owner, 'alice');
  st.setItem('ooh_obs_drafts_v1', '{not json');
  assert.deepEqual(store.list('alice'), []); // corrupt storage is treated as empty
  st.setItem('ooh_obs_drafts_v1', JSON.stringify([{ owner: 7 }, null, 'x']));
  assert.deepEqual(store.list('alice'), []);
  const broken = {
    getItem: () => null,
    setItem: () => {
      throw new Error('quota');
    },
  };
  assert.equal(createDraftStore(broken).save('alice', draft('d3')).error, 'storage_unavailable');
});

test('draft count and size are capped', () => {
  const store = createDraftStore(memoryStorage());
  for (let i = 0; i < MAX_DRAFTS_PER_OWNER; i++)
    assert.equal(store.save('alice', draft(`d${i}`)).ok, true);
  assert.equal(store.save('alice', draft('overflow')).error, 'too_many_drafts');
  assert.equal(store.save('alice', draft('d0', { note: 'edit in place' })).ok, true); // updating is fine
  assert.equal(
    store.save('bob', draft('b1', { note: 'x'.repeat(30_000) })).error,
    'draft_too_large',
  );
});

test('deleting an account removes its observations, private locations and idempotency keys', () => {
  const be = createMockBackend();
  const p = base({ client_operation_id: 'keep-op' });
  const rec = be.submit(alice, 'wildlife', p);
  be.submit(bob, 'wildlife', base());
  assert.deepEqual(be.deleteMyData(alice), { deleted: 1 });
  assert.equal(be.listMine(alice, 'wildlife').length, 0);
  assert.equal(be.listMine(bob, 'wildlife').length, 1);
  assert.equal(be._privateCount(), 1);
  assert.equal(
    code(() => be.getPrivateLocation(mod, rec.id)),
    'not_found',
  );
  assert.notEqual(be.submit(alice, 'wildlife', p).id, rec.id); // key was cleared too
});

test('toPublicProjection only emits whitelisted keys', () => {
  const rec = {
    id: 'x',
    domain: 'pollution',
    category: 'litter',
    note: 'n',
    observed_at: 't',
    public_position: 'hidden',
    public_cell: { lat: 1, lng: 2 },
    media: [{}, {}],
    ai_suggestion: null,
    created_by_id: 'u',
    client_operation_id: 'o',
    lat: 9,
    lng: 9,
    exact: { lat: 9, lng: 9 },
    wording_review: true,
  };
  assert.deepEqual(Object.keys(toPublicProjection(rec)).sort(), [
    'ai_assisted',
    'ai_label',
    'category',
    'domain',
    'id',
    'note',
    'note_withheld',
    'observed_at',
    'photo_count',
    'public_cell',
    'public_position',
  ]);
});

// --- review follow-ups -----------------------------------------------------------------------

test('free text is never public in either domain; the owner still sees it', () => {
  const be = createMockBackend();
  const w = be.submit(alice, 'wildlife', base({ note: 'nest in the old oak by the bridge' }));
  be.moderate(mod, w.id, 'approved');
  const [pw] = be.listPublic('wildlife');
  assert.equal(pw.note, '');
  assert.equal(pw.note_withheld, true);
  assert.equal(be.listMine(alice, 'wildlife')[0].note, 'nest in the old oak by the bridge'); // owner still sees it
  const p = be.submit(alice, 'pollution', base({ category: 'litter', note: 'bags by the path' }));
  be.moderate(mod, p.id, 'approved');
  const [pp] = be.listPublic('pollution');
  assert.equal(pp.note, '');
  assert.equal(pp.note_withheld, true);
  assert.equal(be.listMine(alice, 'pollution')[0].note, 'bags by the path');
});

test('coordinate-looking text is recognised in many written forms', () => {
  for (const t of [
    'nest at 51.50, -0.12',
    '51.5 -0.1',
    'at 51.5 N, 0.1 W',
    '40 42 46 N 74 0 21 W',
    "40° 42' N",
    '9C3XGV4G+2R',
    '///filled.count.soap',
    'lat 51.50735 lng -0.12776',
  ])
    assert.equal(looksLikeCoordinates(t), true, t);
  for (const t of ['Two birds near the lake at 6.30 pm', 'about 3 bags', 'a bag by the path'])
    assert.equal(looksLikeCoordinates(t), false, t);
});

test('coordinates must be plain decimal numbers; grid cells stay inside the valid range at the edges', () => {
  for (const v of ['1e1', '0x10', '1,5', 'NaN', '--5', ''])
    assert.equal(validateCoordinates(v, '10').ok, false, v);
  assert.equal(validateCoordinates(' 51.5 ', '-0.12').ok, true);
  const edge = gridCell(90, 180, 0.01);
  assert.ok(edge.lat <= 90 && edge.lng <= 180, JSON.stringify(edge));
  const sw = gridCell(-90, -180, 0.01);
  assert.ok(sw.lat >= -90 && sw.lng >= -180);
});

test('the sandbox flag is an exact match only', () => {
  assert.equal(sandboxEnabled({ VITE_SANDBOX_WILDLIFE_POLLUTION: 'On' }), false);
  assert.equal(sandboxEnabled({ VITE_SANDBOX_WILDLIFE_POLLUTION: ' on' }), false);
});

test('a draft store survives a localStorage that throws on access', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('SecurityError');
    },
  });
  try {
    const store = createDraftStore(); // default storage resolved safely
    assert.deepEqual(store.list('alice'), []);
    assert.equal(store.save('alice', { id: 'd1', domain: 'wildlife' }).ok, false);
  } finally {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete globalThis.localStorage;
  }
});

test('discarding a draft frees space under the per-owner cap', () => {
  const mem = new Map();
  const store = createDraftStore({
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
  });
  for (let i = 0; i < MAX_DRAFTS_PER_OWNER; i++)
    assert.equal(store.save('alice', { id: `d${i}`, domain: 'wildlife' }).ok, true);
  assert.equal(store.save('alice', { id: 'extra', domain: 'wildlife' }).error, 'too_many_drafts');
  store.remove('alice', 'd0');
  assert.equal(store.save('alice', { id: 'extra', domain: 'wildlife' }).ok, true);
  assert.equal(store.get('bob', 'extra'), null);
});

test('drafts never store coordinates, and drop a note that looks like coordinates', () => {
  const st = memoryStorage();
  const store = createDraftStore(st);
  assert.equal(
    store.save(
      'alice',
      draft('d1', { private_position: { lat: '51.50735', lng: '-0.12776' }, note: 'fine note' }),
    ).ok,
    true,
  );
  assert.equal(store.save('alice', draft('d2', { note: 'bags at 51.50735, -0.12776' })).ok, true);
  const raw = st.getItem('ooh_obs_drafts_v1');
  assert.ok(
    !raw.includes('51.50735') && !raw.includes('-0.12776') && !raw.includes('private_position'),
  );
  assert.equal(store.get('alice', 'd1').note, 'fine note');
  assert.equal(store.get('alice', 'd2').note, '');
});

test("signing out or switching user drops the previous user's entries and exact coordinates", () => {
  const b = createMockBackend();
  const alice = { userId: 'alice', role: 'user' };
  b.switchUser('alice');
  b.submit(alice, 'wildlife', base());
  assert.equal(b._privateCount(), 1);
  assert.equal(b.listMine(alice, 'wildlife').length, 1);
  b.switchUser(null); // sign out
  assert.equal(b._privateCount(), 0);
  assert.deepEqual(b.listMine(alice, 'wildlife'), []);
});
