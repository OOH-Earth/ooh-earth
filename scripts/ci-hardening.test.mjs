// Properties of ci.yml that must not quietly regress. Plain text checks, like ci-workflow-guard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activeLines } from './ci-workflow-guard.mjs';

const ci = activeLines(readFileSync('.github/workflows/ci.yml', 'utf8')).join('\n');

export function problems(text) {
  const found = [];
  const top = text.match(/^permissions:\n((?: {2}.*\n)+)/m)?.[1] ?? '';
  if (!top || /write/.test(top)) found.push('top-level permissions must be read-only');
  const checkouts = text.match(/uses: actions\/checkout@.*\n(?: {8}.*\n| {10}.*\n)*/g) ?? [];
  if (checkouts.some((step) => !/persist-credentials: false/.test(step)))
    found.push('a checkout keeps the token in git config');
  const jobs = text
    .slice(text.indexOf('\njobs:'))
    .split(/\n(?= {2}[a-z0-9-]+:\n)/)
    .slice(1);
  const names = jobs.map((j) => j.match(/^ {2}([a-z0-9-]+):/)[1]);
  const summary = jobs[names.indexOf('summary')] ?? '';
  for (const name of names.filter((n) => n !== 'summary'))
    if (!summary.includes(`needs.${name}.result`)) found.push(`summary omits ${name}`);
  for (const [i, job] of jobs.entries())
    if (!/timeout-minutes: \d+/.test(job)) found.push(`${names[i]} has no timeout`);
  if (/run: [^|\n]*\$\{\{ *(steps|needs|inputs|github\.event)\./.test(text))
    found.push('an expression is interpolated into shell source');
  return found;
}

test('ci.yml holds the hardening properties', () => {
  assert.deepEqual(problems(ci), []);
});

for (const [name, mutate, expected] of [
  ['top-level write', (t) => t.replace('contents: read', 'contents: write'), /top-level/],
  ['kept credentials', (t) => t.replace('persist-credentials: false', 'x: 1'), /checkout/],
  ['omitted job', (t) => t.replaceAll('needs.build.result', 'x'), /omits build/],
  ['missing timeout', (t) => t.replace(/timeout-minutes: \d+/, 'x: 1'), /no timeout/],
  [
    'interpolated input',
    (t) => `${t}\n      - run: echo \${{ steps.a.outputs.b }}\n`,
    /shell source/,
  ],
]) {
  test(`negative fixture: ${name} is caught`, () => {
    assert.match(problems(mutate(ci)).join('; '), expected);
  });
}
