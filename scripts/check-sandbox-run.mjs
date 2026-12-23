#!/usr/bin/env node
// Guards the Wildlife/Pollution sandbox browser regressions against silent non-execution.
// Those specs skip themselves unless the build has VITE_SANDBOX_WILDLIFE_POLLUTION=on and
// SANDBOX_E2E=1, so an ordinary green pipeline proves nothing about them (a skipped test is
// "collected", and a green run with every test skipped is still green).
//
//   node scripts/check-sandbox-run.mjs flag-on  <report.json>   flagged build: both specs must RUN
//   node scripts/check-sandbox-run.mjs flag-off <report.json>   ordinary build: the exclusion test must RUN
//
// Pure logic is exported for the fixture tests; the CLI only reads a file and sets the exit code.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SANDBOX_SPEC = 'wildlife-pollution-sandbox.spec.ts';
export const UI_SPEC = 'wildlife-pollution-ui.spec.ts';
// Floors, not exact counts: adding tests is fine, deleting or skipping them must be a visible edit here.
export const MIN_PASSED = { [SANDBOX_SPEC]: 11, [UI_SPEC]: 40 };
export const EXCLUSION_TITLE = /routes are absent/i;

export function collect(report) {
  const tests = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const last = t.results?.[t.results.length - 1];
        tests.push({
          file: String(spec.file ?? '')
            .split('/')
            .pop(),
          title: spec.title,
          project: t.projectName,
          status: t.status === 'skipped' ? 'skipped' : (last?.status ?? t.status),
          retries: Math.max(0, (t.results?.length ?? 1) - 1),
        });
      }
    }
    (suite.suites ?? []).forEach(walk);
  };
  (report.suites ?? []).forEach(walk);
  return tests;
}

export function evaluate(mode, report) {
  const problems = [];
  const tests = collect(report).filter((t) => t.project === 'chromium');
  const byFile = (f) => tests.filter((t) => t.file === f);
  if (mode === 'flag-on') {
    for (const f of [SANDBOX_SPEC, UI_SPEC]) {
      const ts = byFile(f);
      if (!ts.length) problems.push(`${f}: no tests were collected`);
      for (const t of ts) {
        if (t.status === 'skipped' && f === SANDBOX_SPEC && EXCLUSION_TITLE.test(t.title)) continue; // by design with the flag on
        if (t.status !== 'passed')
          problems.push(`${f}: "${t.title}" is ${t.status}, expected passed`);
        if (t.retries)
          problems.push(
            `${f}: "${t.title}" needed ${t.retries} retr${t.retries > 1 ? 'ies' : 'y'} (a flake is a defect until explained)`,
          );
      }
      const passed = ts.filter((t) => t.status === 'passed').length;
      if (passed < MIN_PASSED[f])
        problems.push(`${f}: ${passed} passed, floor is ${MIN_PASSED[f]}`);
    }
  } else if (mode === 'flag-off') {
    const t = byFile(SANDBOX_SPEC).filter((x) => EXCLUSION_TITLE.test(x.title));
    if (t.length !== 1)
      problems.push(`flag-off exclusion test: found ${t.length}, expected exactly 1`);
    else if (t[0].status !== 'passed')
      problems.push(`flag-off exclusion test is ${t[0].status}, expected passed`);
    // With the flag off every flagged test must stay skipped (they must not run against an unflagged build).
    for (const f of [SANDBOX_SPEC, UI_SPEC])
      for (const x of byFile(f))
        if (x !== t[0] && x.status !== 'skipped')
          problems.push(`${f}: "${x.title}" ran (${x.status}) on an unflagged build`);
  } else {
    problems.push(`unknown mode "${mode}"`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , mode, path] = process.argv;
  let report;
  try {
    report = JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    console.error(`SANDBOX_GUARD_FAIL: cannot read report ${path}: ${e.message}`);
    process.exit(1);
  }
  const problems = evaluate(mode, report);
  if (problems.length) {
    console.error(`SANDBOX_GUARD_FAIL (${mode}):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`SANDBOX_GUARD_OK (${mode})`);
}
