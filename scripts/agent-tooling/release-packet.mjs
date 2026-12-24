// Advisory validator for a release packet. Reads one local JSON file and reports missing or stale
// evidence. It never approves, merges, deploys, calls a network or executes anything from the packet.
// usage: node scripts/agent-tooling/release-packet.mjs <packet.json>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { APP_IDS } from '../build-target.mjs';

export const AREAS = ['frontend', 'functions', 'config', 'schema', 'data'];

export function checkPacket(p) {
  const out = [];
  const sha = p?.candidate?.sha;
  if (!/^[0-9a-f]{40}$/.test(sha || '')) out.push('candidate SHA must be the full 40 characters');
  if (!p?.candidate?.tree) out.push('candidate tree missing');

  const review = p?.review;
  if (!review) out.push('no independent review');
  else {
    if (review.sha !== sha) out.push('review is of a different SHA than the candidate');
    if (!review.reviewer || review.reviewer === review.author)
      out.push('reviewer is missing or is the author');
    if (review.verdict !== 'approve') out.push(`review verdict is "${review.verdict ?? 'none'}"`);
  }

  // Anything that is not an explicit success on this head is not a pass.
  if (!p?.required_checks?.length) out.push('no required check names listed');
  for (const name of p?.required_checks ?? []) {
    const runs = (p.checks ?? []).filter((c) => c.name === name && c.sha === sha);
    if (!runs.length) out.push(`check "${name}" has no result on the candidate`);
    else if (runs.some((c) => c.conclusion !== 'success'))
      out.push(`check "${name}" is ${runs.map((c) => c.conclusion ?? 'unfinished').join('/')}`);
  }

  const t = p?.tests;
  if (!t || !(t.passed > 0)) out.push('no tests recorded as passed (none run, or all skipped)');
  if (t?.failed > 0) out.push(`${t.failed} test(s) failed`);
  if (t?.skipped > 0 && !t.skip_reason) out.push(`${t.skipped} skipped test(s) with no reason`);
  for (const spec of t?.expected_specs ?? [])
    if (!(t.ran_specs ?? []).includes(spec)) out.push(`expected spec did not run: ${spec}`);

  if (!p?.commits?.length) out.push('commit list missing (git rev-list base..candidate)');
  for (const c of p?.commits ?? [])
    if (!(p.approved_commits ?? []).includes(c)) out.push(`commit not in the approved scope: ${c}`);

  const a = p?.artifact;
  if (!a?.target || !APP_IDS[a.target]) out.push('artifact target missing or unknown');
  else if (a.app_id !== APP_IDS[a.target])
    out.push(`artifact for ${a.target} is built against a different app id`);
  if (!a?.hashes || !Object.keys(a.hashes).length) out.push('artifact hashes missing');

  if (!p?.qualification?.evidence || p.qualification.sha !== sha)
    out.push('no qualification evidence for this SHA');

  if (!p?.changes?.length || p.changes.some((x) => !AREAS.includes(x)))
    out.push(`changes must list some of: ${AREAS.join(', ')}`);
  for (const area of p?.changes ?? [])
    if (!p.rollback?.[area]) out.push(`no rollback reference for ${area}`);

  const ok = p?.approval;
  if (!ok) out.push('owner approval not recorded');
  else if (ok.candidate_sha !== sha || !ok.scope || !ok.by || ok.by_type !== 'human')
    out.push('approval is not a human approval of this exact candidate and scope');

  const d = p?.deployment;
  if (d?.command_succeeded && !(d.serving?.sha === sha && d.serving?.observed_at))
    out.push('deploy reported success but serving this SHA was not observed');
  if (!Array.isArray(p?.known_gaps)) out.push('known_gaps must be listed (may be empty)');
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: release-packet.mjs <packet.json>');
    process.exit(2);
  }
  const problems = checkPacket(JSON.parse(readFileSync(file, 'utf8')));
  console.log(
    problems.length ? problems.join('\n') : 'no missing evidence found (not an approval)',
  );
  process.exit(problems.length ? 1 : 0);
}
