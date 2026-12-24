import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IS_DRAFT,
  OPERATOR,
  LEGAL_PATHS,
  publicationBlockers,
  legalPagesAvailable,
  buildRemovalMailto,
  CONTACT_EMAIL,
} from './legalConfig.js';
import { META } from './routeMeta.js';

test('default build is a draft and still renders the pages', () => {
  assert.equal(IS_DRAFT, true);
  assert.equal(legalPagesAvailable(), true);
});

test('publication is blocked while the operator identity is unset', () => {
  assert.equal(OPERATOR, null);
  assert.ok(publicationBlockers().length > 0);
});

test('every legal route has metadata and is noindex while a draft', () => {
  for (const p of LEGAL_PATHS) {
    assert.ok(META[p], `${p} missing from routeMeta`);
    assert.equal(META[p].noindex, true);
  }
});

test('removal mailto goes only to the owner-confirmed address and carries no extra recipients', () => {
  const href = buildRemovalMailto({
    type: 'own',
    reference: 'https://oohearth.app/location/abc',
    details: 'please remove',
    contact: 'me@example.org',
  });
  assert.ok(href.startsWith(`mailto:${CONTACT_EMAIL}?subject=`));
  assert.ok(!/[?&](cc|bcc)=/i.test(href));
  const body = decodeURIComponent(href.split('body=')[1]);
  assert.match(body, /Contribution link or ID: https:\/\/oohearth\.app\/location\/abc/);
  assert.match(body, /not included identity documents/);
});

test('mailto tolerates empty and hostile input without throwing', () => {
  const href = buildRemovalMailto({
    type: 'zzz',
    reference: '',
    details: '&cc=x@y.z\n',
    contact: '',
  });
  assert.ok(!/[?&]cc=/i.test(href));
});
