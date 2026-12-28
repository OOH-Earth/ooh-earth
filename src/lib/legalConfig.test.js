import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  IS_DRAFT,
  OPERATOR,
  LEGAL_PATHS,
  LEGAL_VERSION,
  operatorProblems,
  publicationBlockers,
  legalPagesAvailable,
  isPublishable,
  buildRemovalMailto,
  CONTACT_EMAIL,
} from './legalConfig.js';
import { META } from './routeMeta.js';

const GOOD_OP = { name: 'David Sidhom', country: 'TH', countryConfirmed: true };
const GOOD_DECISIONS = {
  contributorLicence: 'A',
  retentionSet: true,
  lawfulBasisSet: true,
  operatorContactSet: true,
  handlingCommitmentsSet: true,
  professionalReviewDone: true,
  aiTrainingDecided: true,
  trackingDecided: true,
  agePolicyDecided: true,
  paymentsResolved: true,
  outreachConfirmed: true,
  accountDeletionResolved: true,
};

test('default build is a draft: visible label state, noindex, pages still render', () => {
  assert.equal(IS_DRAFT, true);
  assert.equal(legalPagesAvailable(), true);
});

test('the operator is named accurately and nothing implies incorporation', () => {
  assert.equal(OPERATOR.name, 'David Sidhom');
  assert.equal(OPERATOR.countryConfirmed, false);
  assert.ok(!JSON.stringify(OPERATOR).match(/ltd|limited|cic|inc\b|company|charity/i));
});

test('publication stays blocked until every owner decision is made', () => {
  assert.ok(publicationBlockers().length >= 5);
  assert.deepEqual(publicationBlockers(GOOD_OP, GOOD_DECISIONS, LEGAL_VERSION), []);
});

test('non-empty placeholder strings do not satisfy the operator check', () => {
  for (const name of [
    'TBC',
    'tbd',
    'Your Name',
    '[operator]',
    'N/A',
    'xxx',
    'Example Person',
    'Test User',
    'x',
    '   ',
    'David',
    '<name>',
    'Company Ltd...',
  ]) {
    assert.ok(
      operatorProblems({ ...GOOD_OP, name }).length > 0,
      `accepted ${JSON.stringify(name)}`,
    );
  }
  for (const country of ['TBC', 'Thailand', 'ZZ', 'XX', '', 'T', 'THA', 5, null]) {
    assert.ok(
      operatorProblems({ ...GOOD_OP, country }).length > 0,
      `accepted ${JSON.stringify(country)}`,
    );
  }
  assert.ok(operatorProblems({ ...GOOD_OP, countryConfirmed: 'yes' }).length > 0);
  assert.ok(operatorProblems({ ...GOOD_OP, countryConfirmed: false }).length > 0);
  assert.deepEqual(operatorProblems(GOOD_OP), []);
  assert.ok(operatorProblems(null).length > 0);
});

test('decisions must hold recognised values; truthy strings are not enough', () => {
  const bad = (d) => publicationBlockers(GOOD_OP, { ...GOOD_DECISIONS, ...d }, LEGAL_VERSION);
  assert.ok(bad({ contributorLicence: 'tbc' }).length);
  assert.ok(bad({ contributorLicence: 'C' }).length);
  assert.ok(bad({ retentionSet: 'yes' }).length);
  assert.ok(bad({ handlingCommitmentsSet: 1 }).length);
  assert.ok(bad({ professionalReviewDone: 'done' }).length);
  assert.ok(publicationBlockers(GOOD_OP, GOOD_DECISIONS, '9.9').length);
  assert.ok(publicationBlockers(GOOD_OP, GOOD_DECISIONS, null).length);
});

test('a final status with blockers is neither publishable nor available', () => {
  const blockers = publicationBlockers();
  assert.equal(isPublishable('final', blockers), false);
  assert.equal(legalPagesAvailable('final', blockers), false);
  assert.equal(isPublishable('final', []), true);
  assert.equal(isPublishable('draft', []), false);
});

test('every legal route has metadata and is noindex while not publishable', () => {
  for (const p of LEGAL_PATHS) {
    assert.ok(META[p], `${p} missing from routeMeta`);
    assert.equal(META[p].noindex, true);
  }
});

const GUARD = fileURLToPath(new URL('../../scripts/check-legal-final.mjs', import.meta.url));
test('the build guard passes a draft build and refuses a final build with blockers', () => {
  const run = (status) =>
    spawnSync(process.execPath, [GUARD], {
      env: { ...process.env, VITE_LEGAL_STATUS: status },
      encoding: 'utf8',
    });
  assert.equal(run('draft').status, 0);
  assert.equal(run('').status, 0);
  const final = run('final');
  assert.equal(final.status, 1);
  assert.match(final.stderr, /refusing a final legal build/);
  assert.match(final.stderr, /Contributor licence not chosen/);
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

test('every unresolved decision alone blocks a final build', () => {
  for (const k of [
    'aiTrainingDecided',
    'trackingDecided',
    'agePolicyDecided',
    'paymentsResolved',
    'outreachConfirmed',
    'accountDeletionResolved',
  ]) {
    assert.equal(
      publicationBlockers(GOOD_OP, { ...GOOD_DECISIONS, [k]: false }, LEGAL_VERSION).length,
      1,
      k,
    );
  }
});
