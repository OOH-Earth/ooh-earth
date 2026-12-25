import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { APP_IDS, appIdFor, inspectDist, verifyBuildEnv, verifyDist } from './build-target.mjs';

const { backup: BACKUP, production: PROD } = APP_IDS;
const CLI = new URL('./verify-build-target.mjs', import.meta.url).pathname;

// Synthetic dist: only the shape the guard reads. No real build output, nothing deployable.
function fixture(
  callSite,
  { extra = '', base = 'typeof window<"u"?window.location.origin:""' } = {},
) {
  const dir = mkdtempSync(join(tmpdir(), 'bt-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(
    join(dir, 'index.html'),
    '<script type="module" src="/assets/index-abc123.js"></script>',
  );
  writeFileSync(
    join(dir, 'assets', 'index-abc123.js'),
    // resolver declaration (parameter named envId) + the single call site, as the minifier emits them
    `function o$({envId:e,dev:t}){return(e||"").trim()||"${PROD}"}const a=()=>o$(${callSite});const q={appBaseUrl:${base}};${extra}`,
  );
  return dir;
}
const cleanup = (d) => rmSync(d, { recursive: true, force: true });

test('NEGATIVE: default build (app id omitted -> production fallback) is rejected for BOTH targets', () => {
  const d = fixture('{envId:void 0,dev:!1,allowProduction:void 0}');
  try {
    assert.deepEqual(inspectDist(d).sites, ['unset']);
    assert.throws(() => verifyDist(d, 'backup'), /fall back to PRODUCTION/);
    assert.throws(() => verifyDist(d, 'production'), /fall back to PRODUCTION/);
  } finally {
    cleanup(d);
  }
});

test('NEGATIVE: a production-targeted bundle cannot pass as backup, and vice versa', () => {
  const p = fixture(`{envId:"${PROD}",dev:!1}`);
  const b = fixture(`{envId:"${BACKUP}",dev:!1}`);
  try {
    assert.throws(() => verifyDist(p, 'backup'), /not the backup app id/);
    assert.throws(() => verifyDist(b, 'production'), /not the production app id/);
  } finally {
    cleanup(p);
    cleanup(b);
  }
});

test('POSITIVE: explicitly targeted bundles pass for their own target only', () => {
  const p = fixture(`{envId:"${PROD}",dev:!1}`);
  const b = fixture(`{envId:"${BACKUP}",dev:!1}`);
  try {
    assert.equal(verifyDist(p, 'production').appId, PROD);
    assert.equal(verifyDist(b, 'backup').appId, BACKUP);
  } finally {
    cleanup(p);
    cleanup(b);
  }
});

test('NEGATIVE: the production id merely appearing elsewhere in a backup bundle is not a call site', () => {
  const b = fixture(`{envId:"${BACKUP}",dev:!1}`, { extra: `const LIVE="${PROD}";` });
  try {
    assert.equal(verifyDist(b, 'backup').appId, BACKUP);
  } finally {
    cleanup(b);
  }
});

test('fails closed when the wiring cannot be found (bundle shape changed)', () => {
  const d = mkdtempSync(join(tmpdir(), 'bt-'));
  mkdirSync(join(d, 'assets'));
  writeFileSync(join(d, 'index.html'), '<script src="/assets/index-zzz.js"></script>');
  writeFileSync(join(d, 'assets', 'index-zzz.js'), 'console.log(1)');
  try {
    assert.throws(() => verifyDist(d, 'backup'), /Failing closed/);
  } finally {
    cleanup(d);
  }
});

test('build env: explicit matching id required; omitted or wrong id rejected', () => {
  assert.doesNotThrow(() => verifyBuildEnv('backup', { VITE_BASE44_APP_ID: BACKUP }));
  assert.throws(() => verifyBuildEnv('backup', {}), /not set/);
  assert.throws(() => verifyBuildEnv('backup', { VITE_BASE44_APP_ID: '  ' }), /not set/);
  assert.throws(() => verifyBuildEnv('backup', { VITE_BASE44_APP_ID: PROD }), /does not match/);
  assert.throws(
    () => verifyBuildEnv('production', { VITE_BASE44_APP_ID: BACKUP }),
    /does not match/,
  );
  assert.throws(() => verifyBuildEnv('production', {}), /not set/);
  assert.throws(() => appIdFor('staging'), /Unknown target/);
});

test('a pasted 24-hex value that is not one of our app ids is never echoed', () => {
  const odd = 'abcdef0123456789abcdef01';
  try {
    verifyBuildEnv('backup', { VITE_BASE44_APP_ID: odd });
    assert.fail('should have thrown');
  } catch (e) {
    assert.ok(!e.message.includes(odd), e.message);
  }
});

test('every site deploy in the release scripts is preceded by verifyDist', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['scripts/release.mjs', 'scripts/release-certification.mjs']) {
    const src = readFileSync(f, 'utf8');
    const deploys = [...src.matchAll(/'site',\s*'deploy'/g)].map((m) => m.index);
    const guards = [...src.matchAll(/verifyDist\(/g)].map((m) => m.index);
    assert.ok(deploys.length > 0, `${f}: no deploy found (test out of date?)`);
    for (const d of deploys)
      assert.ok(
        guards.some((g) => g < d),
        `${f}: a site deploy at ${d} has no verifyDist before it`,
      );
  }
});

test('build env: auth/base URL must stay on the target host, https, no credentials', () => {
  const ok = { VITE_BASE44_APP_ID: BACKUP };
  assert.doesNotThrow(() =>
    verifyBuildEnv('backup', {
      ...ok,
      VITE_BASE44_APP_BASE_URL: 'https://ooh-earth-backup.base44.app',
    }),
  );
  assert.throws(
    () => verifyBuildEnv('backup', { ...ok, VITE_BASE44_APP_BASE_URL: 'https://oohearth.app' }),
    /not allowed for a backup/,
  );
  assert.throws(
    () =>
      verifyBuildEnv('backup', {
        ...ok,
        VITE_BASE44_APP_BASE_URL: 'http://ooh-earth-backup.base44.app',
      }),
    /not allowed/,
  );
  assert.throws(
    () =>
      verifyBuildEnv('backup', {
        ...ok,
        VITE_BASE44_APP_BASE_URL: 'https://u:p@ooh-earth-backup.base44.app',
      }),
    /credentials/,
  );
  assert.throws(
    () => verifyBuildEnv('backup', { ...ok, VITE_BASE44_APP_BASE_URL: 'not a url' }),
    /not a valid URL/,
  );
  assert.throws(
    () => verifyBuildEnv('backup', { ...ok, VITE_BASE44_FUNCTIONS_VERSION: 'a b;c' }),
    /unexpected format/,
  );
});

test('no secret reaches output: wrong-variable values and credentials are never echoed', () => {
  const secret = 'sk_live_SUPERSECRET_0123456789';
  for (const env of [
    { VITE_BASE44_APP_ID: secret },
    {
      VITE_BASE44_APP_ID: BACKUP,
      VITE_BASE44_APP_BASE_URL: `https://user:${secret}@ooh-earth-backup.base44.app`,
    },
    { VITE_BASE44_APP_ID: BACKUP, VITE_BASE44_APP_BASE_URL: `https://${secret}.example.com` },
    { VITE_BASE44_APP_ID: BACKUP, VITE_BASE44_FUNCTIONS_VERSION: secret + ' x' },
  ]) {
    try {
      verifyBuildEnv('backup', env);
      assert.fail('should have thrown');
    } catch (e) {
      assert.ok(!e.message.includes('SUPERSECRET'), e.message);
    }
  }
});

test('CLI: exit codes and output (no env values) for default, wrong and correct bundles', () => {
  const secret = 'canary-do-not-print-42';
  const run = (dir, args, env = {}) =>
    spawnSync(process.execPath, [CLI, dir, ...args], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, CANARY: secret, ...env },
    });
  const bad = fixture('{envId:void 0,dev:!1}');
  const good = fixture(`{envId:"${BACKUP}",dev:!1}`);
  try {
    let r = run(bad, ['backup']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /BUILD_TARGET_FAIL/);
    r = run(good, ['backup']);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /BUILD_TARGET_OK target=backup/);
    r = run(good, ['production']);
    assert.equal(r.status, 1);
    r = run(good, [], {});
    assert.equal(r.status, 1);
    assert.match(r.stderr, /BUILD_TARGET .* required/);
    r = run(good, [], { BUILD_TARGET: 'backup' });
    assert.equal(r.status, 0);
    r = run(good, ['backup', '--env'], {});
    assert.equal(r.status, 1);
    assert.match(r.stderr, /VITE_BASE44_APP_ID is not set/);
    r = run(good, ['backup', '--env'], { VITE_BASE44_APP_ID: BACKUP });
    assert.equal(r.status, 0);
    for (const x of [run(bad, ['backup']), r]) assert.ok(!(x.stdout + x.stderr).includes(secret));
  } finally {
    cleanup(bad);
    cleanup(good);
  }
});

test('NEGATIVE: a baked auth base URL for another host is rejected, and never echoed', () => {
  const site = `{envId:"${BACKUP}",dev:!1}`;
  const wrong = fixture(site, { base: '"https://oohearth.app"' });
  const right = fixture(site, { base: '"https://ooh-earth-backup.base44.app"' });
  const secret = fixture(site, { base: '"sk_live_SUPERSECRET"' });
  const gone = fixture(site, { base: 'z' });
  try {
    assert.throws(() => verifyDist(wrong, 'backup'), /auth base URL is not an allowed backup/);
    assert.equal(verifyDist(right, 'backup').appId, BACKUP);
    assert.throws(
      () => verifyDist(secret, 'backup'),
      (e) => !e.message.includes('SUPERSECRET'),
    );
    assert.throws(() => verifyDist(gone, 'backup'), /Failing closed/);
  } finally {
    [wrong, right, secret, gone].forEach(cleanup);
  }
});

test('the guard runs before any write or target change', async () => {
  const { readFileSync } = await import('node:fs');
  const release = readFileSync('scripts/release.mjs', 'utf8');
  const publish = release.slice(release.indexOf('function publish('));
  assert.ok(publish.indexOf('verifyDist(') < publish.indexOf('atomicWriteJson('));
  const cert = readFileSync('scripts/release-certification.mjs', 'utf8');
  const call = cert.indexOf('bindRuntime(environment, candidateSha);');
  assert.ok(call > 0 && cert.lastIndexOf('verifyDist(', call) > 0);
});
