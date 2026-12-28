#!/usr/bin/env node
// Build guard: an ordinary build must not ship unapproved draft legal pages. Runs after `vite build`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DRAFT_LABEL, LEGAL_PATHS, LEGAL_ROUTES_ENABLED } from '../src/lib/legalConfig.js';

const dist = process.argv[2] || 'dist';
if (LEGAL_ROUTES_ENABLED) {
  console.log('check-legal-dist: legal pages deliberately included (preview or final build)');
  process.exit(0);
}
const found = LEGAL_PATHS.filter((p) => existsSync(join(dist, p, 'index.html'))).map(
  (p) => `prerendered page for ${p}`,
);
for (const name of readdirSync(dist, { recursive: true })) {
  if (!/\.(js|html)$/.test(name)) continue;
  if (readFileSync(join(dist, name), 'utf8').includes(DRAFT_LABEL.split(' — ')[0]))
    found.push(`draft legal text in ${name}`);
}
if (found.length) {
  console.error(
    `check-legal-dist: draft legal content in an ordinary build:\n - ${found.join('\n - ')}`,
  );
  process.exit(1);
}
console.log('check-legal-dist: no draft legal pages in this build, OK');
