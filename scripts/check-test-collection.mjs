// Fails when a spec that CI is meant to run registers no tests. A spec whose
// test.describe() call is lost still parses, and the suite stays green.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const specs = (dir, prefix = '') =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? e.name === 'preprod' // separate config and workflow
        ? []
        : specs(`${dir}/${e.name}`, `${prefix}${e.name}/`)
      : e.name.endsWith('.spec.ts')
        ? [prefix + e.name]
        : [],
  );

const report = JSON.parse(
  execFileSync('npx', ['playwright', 'test', '--list', '--reporter=json'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  }),
);
const collected = new Map(); // project -> Set(spec file)
const walk = (suite) => {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      if (!collected.has(t.projectName)) collected.set(t.projectName, new Set());
      collected.get(t.projectName).add(spec.file);
    }
  }
  (suite.suites ?? []).forEach(walk);
};
report.suites.forEach(walk);

// Node 20 cannot import the TypeScript config, so read the mobile list as text.
const mobile = [
  ...readFileSync('playwright.config.ts', 'utf8')
    .split("name: 'mobile-chromium'")[1]
    .split('webServer')[0]
    .matchAll(/'([\w-]+\.spec\.ts)'/g),
].map((m) => m[1]);

const missing = [
  ...specs('e2e')
    .filter((f) => !collected.get('chromium')?.has(f))
    .map((f) => `chromium: ${f}`),
  ...mobile
    .filter((f) => !collected.get('mobile-chromium')?.has(f))
    .map((f) => `mobile-chromium: ${f}`),
];
if (missing.length) {
  console.error(`Spec files that register no tests:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
console.log(
  [...collected].map(([p, files]) => `${p}: ${files.size} spec files collected`).join('\n'),
);
