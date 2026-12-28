#!/usr/bin/env node
// Build guard: refuses a "final" legal build while any publication blocker remains. Runs first in
// `npm run build` (the Base44 buildCommand). A draft build always passes. The pages also fail
// closed at runtime, so a direct `vite build` cannot publish final wording either.
import { LEGAL_STATUS, publicationBlockers } from '../src/lib/legalConfig.js';

if (LEGAL_STATUS !== 'final') {
  console.log('check-legal-final: draft legal pages (VITE_LEGAL_STATUS is not "final"), OK');
  process.exit(0);
}
const blockers = publicationBlockers();
if (blockers.length) {
  console.error('check-legal-final: refusing a final legal build. Blockers:');
  for (const b of blockers) console.error(` - ${b}`);
  process.exit(1);
}
console.log('check-legal-final: final legal build permitted');
