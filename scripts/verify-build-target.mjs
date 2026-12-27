#!/usr/bin/env node
// usage: node scripts/verify-build-target.mjs <dist-dir> [backup|production] [--env]
//   target defaults to $BUILD_TARGET. Exits non-zero when the bundle is not provably aimed at it.
//   --env also validates the build-time environment (use it right after `vite build`).
import { verifyBuildEnv, verifyDist } from './build-target.mjs';

const args = process.argv.slice(2);
const withEnv = args.includes('--env');
const [dist, targetArg] = args.filter((a) => !a.startsWith('--'));
const target = targetArg || process.env.BUILD_TARGET;
try {
  if (!dist)
    throw new Error('usage: verify-build-target.mjs <dist-dir> [backup|production] [--env]');
  if (!target) throw new Error('BUILD_TARGET (backup|production) is required for a release build.');
  if (withEnv) verifyBuildEnv(target);
  const r = verifyDist(dist, target);
  console.log(`BUILD_TARGET_OK target=${target} app_id=${r.appId} entry=${r.entry}`);
} catch (error) {
  console.error(`BUILD_TARGET_FAIL ${error.message}`);
  process.exit(1);
}
