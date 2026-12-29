// Advisory, local, read-only checks used by the agent skills. Run by hand; not part of CI.
// usage: checks.mjs record <release.json> | policy <diff-file> | html <raw.html> <expected.json>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const STATUSES = [
  'local',
  'pushed',
  'reviewed',
  'ci-green',
  'backup-qualified',
  'merged',
  'deployed',
  'live-verified',
  'blocked',
];
const t = (v) => Date.parse(v);

export function checkRecord(r) {
  const problems = [];
  const sha = r?.candidate?.sha;
  if (!STATUSES.includes(r?.status)) problems.push(`unknown status: ${r?.status}`);
  if (!/^[0-9a-f]{7,40}$/i.test(sha || '')) problems.push('candidate SHA missing or malformed');
  const needs = (...s) => s.includes(r?.status);
  const late = ['merged', 'deployed', 'live-verified'];
  if (r?.review && r.review.sha !== sha)
    problems.push(`stale review: reviewed ${r.review.sha}, candidate ${sha}`);
  if (needs('reviewed', ...late) && !r.review) problems.push(`${r.status} without a review`);
  if (r?.review && r.review.reviewer === r.candidate?.author)
    problems.push('review is by the author');
  if (needs('ci-green', ...late) && !(r.ci?.sha === sha && r.ci?.conclusion === 'success'))
    problems.push('no successful CI result on the candidate SHA');
  for (const f of r?.findings ?? [])
    if (f.scope === 'live' && !(f.verified_on_sha && f.verified_on_sha === r.serving?.sha))
      problems.push(`"${f.id}" is called live but was not verified on the serving SHA`);
  for (const test of r?.tests ?? [])
    if (test.first_result === 'failed' && !test.explanation)
      problems.push(`unexplained first failure: ${test.name}`);
  const b = r?.backup;
  if (needs('backup-qualified') && !b) problems.push('backup-qualified without a BACKUP window');
  if (b) {
    if (!b.restore_owner) problems.push('no one is named to restore BACKUP');
    if (b.restore_started && !(t(b.restore_started) >= t(b.verification_finished)))
      problems.push('BACKUP restore began before artifact verification finished');
  }
  if (needs('live-verified') && !(r.serving?.sha === sha && r.serving?.observed_at))
    problems.push('live-verified without an observation of this SHA being served');
  if (needs('blocked') && !r.blocked_reason) problems.push('blocked without a reason');
  return problems;
}

// Keyword net over ADDED and REMOVED lines of a unified diff. A hit means "ask the owner", not "wrong".
const POLICY = {
  anonymity: /SIGN_IN_REQUIRED|redirectToLogin|sign in to (contribute|submit|report)|anonymous/i,
  age: /\b(18\+|adult|under 18|date of birth|age.?gate)/i,
  licence: /contributor agreement|CC BY|licen[cs]e/i,
  'deletion or retention': /retention|delete(My)?Account|purge|anonymi[sz]e/i,
  'public coordinates': /\b(lat|lng|coordinates)\b.*(public|precis|round)/i,
  counts: /\b(raisedUsd|memberCount|totalCount)\b|community.funded/i,
  payments: /stripe|donorbox|checkout|wallet/i,
  tracking: /analytics|tracking|session.?record|posthog|gtag/i,
};
export function policyFlags(diff) {
  const lines = diff.split('\n').filter((l) => /^[+-](?![+-])/.test(l));
  return Object.entries(POLICY)
    .filter(([, re]) => lines.some((l) => re.test(l)))
    .map(([name]) => name);
}

// Raw (not executed) HTML against what the route is meant to say: what a crawler sees first.
export function checkRawHtml(html, expected) {
  const robots = [...html.matchAll(/<meta[^>]+name=["']robots["'][^>]*>/gi)].map(
    (m) => m[0].match(/content=["']([^"']*)/i)?.[1] ?? '',
  );
  const title = html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? '';
  const problems = [];
  if (robots.length > 1) problems.push('more than one robots tag in raw HTML');
  if (expected.robots && (robots[0] ?? '') !== expected.robots)
    problems.push(`raw robots "${robots[0] ?? ''}" differs from expected "${expected.robots}"`);
  if (expected.title && title !== expected.title)
    problems.push(`raw title "${title}" differs from expected "${expected.title}"`);
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [cmd, a, b] = process.argv.slice(2);
  const read = (p) => readFileSync(p, 'utf8');
  let out;
  if (cmd === 'record' && a) out = checkRecord(JSON.parse(read(a)));
  else if (cmd === 'policy' && a) out = policyFlags(read(a)).map((f) => `owner decision: ${f}`);
  else if (cmd === 'html' && a && b) out = checkRawHtml(read(a), JSON.parse(read(b)));
  else {
    console.error(
      'usage: checks.mjs record <json> | policy <diff> | html <raw.html> <expected.json>',
    );
    process.exit(2);
  }
  console.log(out.length ? out.join('\n') : 'no problems found by these checks');
  process.exit(out.length ? 1 : 0);
}
