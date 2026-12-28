import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAudit } from './audit-gate.mjs';

const report = (over = {}) => {
  const counts = { info: 0, low: 0, moderate: 0, high: 0, critical: 0, ...over };
  counts.total ??= Object.values(counts).reduce((a, b) => a + b, 0);
  return JSON.stringify({ auditReportVersion: 2, metadata: { vulnerabilities: counts } });
};
const REGISTRY_ERROR = JSON.stringify({
  message: 'request to https://registry.npmjs.org failed',
  error: { code: 'ENOTFOUND', summary: 'network' },
});

test('clean report passes', () => {
  assert.equal(evaluateAudit(report(), 0).status, 'clean');
});

test('moderate and low findings do not block, even though npm exits 1', () => {
  assert.equal(evaluateAudit(report({ low: 2, moderate: 4 }), 1).status, 'clean');
});

test('high or critical findings block', () => {
  assert.equal(evaluateAudit(report({ high: 2 }), 1).status, 'vulnerable');
  assert.equal(evaluateAudit(report({ critical: 1 }), 1).status, 'vulnerable');
});

test('the previous inline check passed a registry error', () => {
  const r = JSON.parse(REGISTRY_ERROR);
  const m = r.metadata?.vulnerabilities || {};
  assert.equal((m.high || 0) + (m.critical || 0), 0, 'old logic: zero findings, gate passed');
  assert.equal(evaluateAudit(REGISTRY_ERROR, 1).status, 'error');
});

for (const [name, text, code] of [
  ['empty output', '', 1],
  ['malformed JSON', '{"metadata":', 0],
  ['null', 'null', 0],
  ['missing version', '{"metadata":{"vulnerabilities":{}}}', 0],
  ['old report version', '{"auditReportVersion":1,"metadata":{"vulnerabilities":{}}}', 0],
  ['missing counts', '{"auditReportVersion":2,"metadata":{}}', 0],
  ['missing one level', '{"auditReportVersion":2,"metadata":{"vulnerabilities":{"high":0}}}', 0],
  ['negative count', report({ high: -1 }), 0],
  ['string count', report({ high: '0', total: 0 }), 0],
  ['total mismatch', report({ high: 0, total: 3 }), 0],
  ['unexpected exit code', report(), 7],
  ['no exit code', report(), NaN],
]) {
  test(`${name} is a tool failure`, () => {
    assert.equal(evaluateAudit(text, code).status, 'error');
  });
}
