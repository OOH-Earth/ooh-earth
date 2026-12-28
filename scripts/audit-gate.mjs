// Decides the dependency-audit result from `npm audit --json`. Anything that is not a complete
// audit report is a tool failure and blocks: a gate that cannot read its input must not pass.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LEVELS = ['info', 'low', 'moderate', 'high', 'critical'];
const BLOCKING = ['high', 'critical'];
const fail = (reason) => ({ status: 'error', reason });

/** @returns {{status: 'clean'|'vulnerable'|'error', reason: string, counts?: object}} */
export function evaluateAudit(text, npmExitCode) {
  // npm exits 0 (nothing found) or 1 (something found, or it failed: the report tells which).
  if (![0, 1].includes(npmExitCode)) return fail(`npm audit exited with ${npmExitCode}`);
  let report;
  try {
    report = JSON.parse(text);
  } catch {
    return fail('report is empty or not valid JSON');
  }
  if (!report || typeof report !== 'object') return fail('report is not an object');
  if (report.error) return fail(`npm reported an error: ${report.error.code ?? 'unknown code'}`);
  if (report.auditReportVersion !== 2)
    return fail(`unsupported report version: ${report.auditReportVersion ?? 'missing'}`);
  const counts = report.metadata?.vulnerabilities;
  if (!counts) return fail('report has no vulnerability counts');
  for (const level of [...LEVELS, 'total']) {
    if (!Number.isInteger(counts[level]) || counts[level] < 0)
      return fail(`invalid ${level} count`);
  }
  if (LEVELS.reduce((sum, level) => sum + counts[level], 0) !== counts.total)
    return fail('counts do not add up to the total');
  const blocking = BLOCKING.reduce((sum, level) => sum + counts[level], 0);
  return {
    status: blocking ? 'vulnerable' : 'clean',
    reason: `${blocking} high or critical, ${counts.total - blocking} lower`,
    counts,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, exitCode] = process.argv.slice(2);
  let text = '';
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    // handled below as an empty report
  }
  const result = evaluateAudit(text, Number(exitCode));
  console.log(`Production dependencies (development dependencies are NOT audited by this gate).`);
  console.log(`Audit ${result.status}: ${result.reason}`);
  process.exit(result.status === 'clean' ? 0 : 1);
}
