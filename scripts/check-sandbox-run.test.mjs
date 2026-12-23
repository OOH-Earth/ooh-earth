// Fixture tests for scripts/check-sandbox-run.mjs. Run: npm run test:sandbox-ci-guard
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, SANDBOX_SPEC, UI_SPEC, MIN_PASSED } from './check-sandbox-run.mjs';

const t = (file, title, status, retries = 0, project = 'chromium') => ({
  file,
  title,
  projectName: project,
  status: status === 'skipped' ? 'skipped' : 'expected',
  results: Array.from({ length: retries + 1 }, (_, i) => ({
    status: i === retries ? status : 'failed',
  })),
});
const report = (items) => ({
  suites: [{ specs: items.map((i) => ({ file: `e2e/${i.file}`, title: i.title, tests: [i] })) }],
});
const many = (file, n, status = 'passed') =>
  Array.from({ length: n }, (_, i) => t(file, `${file} #${i}`, status));
const EXCL = t(SANDBOX_SPEC, 'routes are absent without the flag', 'skipped');
const flagOn = (over = {}) => [
  ...many(SANDBOX_SPEC, MIN_PASSED[SANDBOX_SPEC]),
  EXCL,
  ...many(UI_SPEC, MIN_PASSED[UI_SPEC]),
  ...Object.values(over),
];

test('flag-on: a clean run passes (the exclusion test may skip by design)', () =>
  assert.deepEqual(evaluate('flag-on', report(flagOn())), []));

test('flag-on: every UI test skipped (the silent-green case) is rejected', () => {
  const r = report([...many(SANDBOX_SPEC, 11), EXCL, ...many(UI_SPEC, 40, 'skipped')]);
  const p = evaluate('flag-on', r);
  assert.ok(p.some((x) => /is skipped/.test(x)) && p.some((x) => /floor/.test(x)));
});

test('flag-on: a spec that collected nothing is rejected', () =>
  assert.ok(
    evaluate('flag-on', report([...many(SANDBOX_SPEC, 11), EXCL])).some((x) =>
      /no tests were collected/.test(x),
    ),
  ));

test('flag-on: one deleted test (below the floor) is rejected', () =>
  assert.ok(
    evaluate('flag-on', report([...many(SANDBOX_SPEC, 11), EXCL, ...many(UI_SPEC, 39)])).some((x) =>
      /floor/.test(x),
    ),
  ));

test('flag-on: a failure is rejected', () =>
  assert.ok(
    evaluate('flag-on', report([...flagOn(), t(UI_SPEC, 'extra', 'failed')])).some((x) =>
      /expected passed/.test(x),
    ),
  ));

test('flag-on: a retried test is flagged even if it finally passed', () =>
  assert.ok(
    evaluate('flag-on', report([...flagOn(), t(UI_SPEC, 'flaky one', 'passed', 1)])).some((x) =>
      /retr/.test(x),
    ),
  ));

test('flag-on: other projects are ignored', () =>
  assert.deepEqual(
    evaluate(
      'flag-on',
      report([...flagOn(), t(UI_SPEC, 'mobile skip', 'skipped', 0, 'mobile-chromium')]),
    ),
    [],
  ));

test('flag-off: the exclusion test must run, and flagged tests must stay skipped', () => {
  const ok = report([
    t(SANDBOX_SPEC, 'routes are absent without the flag', 'passed'),
    ...many(SANDBOX_SPEC, 11, 'skipped'),
    ...many(UI_SPEC, 40, 'skipped'),
  ]);
  assert.deepEqual(evaluate('flag-off', ok), []);
});

test('flag-off: an exclusion test that skipped is rejected', () =>
  assert.ok(evaluate('flag-off', report([EXCL])).some((x) => /expected passed/.test(x))));

test('flag-off: a flagged test that ran on an unflagged build is rejected', () => {
  const r = report([
    t(SANDBOX_SPEC, 'routes are absent without the flag', 'passed'),
    t(UI_SPEC, 'ran', 'passed'),
  ]);
  assert.ok(evaluate('flag-off', r).some((x) => /unflagged build/.test(x)));
});

test('unknown mode is rejected', () => assert.ok(evaluate('x', report([])).length));
