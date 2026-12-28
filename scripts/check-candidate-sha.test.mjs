import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve('scripts/check-candidate-sha.sh');

test('accepts only a full SHA that is on an origin branch', () => {
  const dir = mkdtempSync(join(tmpdir(), 'candidate-'));
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...args], {
      cwd: dir,
      encoding: 'utf8',
    }).trim();
  const run = (value) => spawnSync('bash', [script, value], { cwd: dir }).status;
  try {
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'on a branch');
    const onBranch = git('rev-parse', 'HEAD');
    git('update-ref', 'refs/remotes/origin/main', onBranch);
    git('commit', '-q', '--allow-empty', '-m', 'local only');
    const offBranch = git('rev-parse', 'HEAD');

    assert.equal(run(onBranch), 0);
    assert.notEqual(run(offBranch), 0, 'commit on no origin branch');
    assert.notEqual(run(onBranch.slice(0, 12)), 0, 'short SHA');
    assert.notEqual(run('main'), 0, 'branch name');
    assert.notEqual(run('0'.repeat(40)), 0, 'unknown commit');
    assert.notEqual(run(`${onBranch}"; echo injected; "`), 0, 'shell text');
    assert.notEqual(run(''), 0, 'empty');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
