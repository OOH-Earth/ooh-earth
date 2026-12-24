// Shared facts for the public legal pages. Plain JS so scripts/prerender-meta.mjs can import it.
//
// LEGAL_STATUS is 'draft' unless the build sets VITE_LEGAL_STATUS=final. A draft build labels every
// legal page "Draft for review — not effective terms" and tells search engines not to index it.
// A final build is only allowed once the owner has approved the wording AND the operator details
// below exist; until then the pages fail closed and say they are not available.
const env =
  (typeof import.meta !== 'undefined' && import.meta.env) ||
  (typeof process !== 'undefined' ? process.env : {}) ||
  {};

export const LEGAL_STATUS = env.VITE_LEGAL_STATUS === 'final' ? 'final' : 'draft';
export const IS_DRAFT = LEGAL_STATUS !== 'final';
export const DRAFT_LABEL = 'Draft for review — not effective terms';

export const LEGAL_VERSION = '0.1';
export const LEGAL_DATE = '24 December 2026';
export const CONTACT_EMAIL = 'hello@ooh.earth';

// Controller/operator identity is an owner decision (see the owner packet). Until it is set here,
// a final build refuses to show the pages. Shape: { name, country, contactAddress }.
export const OPERATOR = null;

export function publicationBlockers() {
  const blockers = [];
  if (!OPERATOR || !OPERATOR.name || !OPERATOR.country) {
    blockers.push('Operator / data controller identity and country not confirmed');
  }
  return blockers;
}

/** Final pages may only render when nothing blocks publication. Draft pages always render. */
export function legalPagesAvailable() {
  return IS_DRAFT || publicationBlockers().length === 0;
}

export const LEGAL_PATHS = ['/privacy', '/terms', '/contributor-agreement', '/request-removal'];

export const REMOVAL_TYPES = [
  { value: 'own', label: 'Remove one of my contributions' },
  { value: 'privacy', label: 'A contribution shows me or my private information' },
  { value: 'rights', label: 'A contribution infringes my copyright or other rights' },
  { value: 'safety', label: 'A contribution shows a sensitive or unsafe location' },
  { value: 'other', label: 'Something else' },
];

/** Build the text of a removal-request email. Pure so it can be tested. Never sends anything. */
export function buildRemovalMailto({ type, reference, details, contact }) {
  const label = REMOVAL_TYPES.find((t) => t.value === type)?.label || 'Removal request';
  const lines = [
    `Request type: ${label}`,
    `Contribution link or ID: ${String(reference || '').trim()}`,
    `How to reach me: ${String(contact || '').trim() || '(reply to this email)'}`,
    '',
    String(details || '').trim(),
    '',
    'I have not included identity documents. If you need to check who I am, tell me what you need and why.',
  ];
  const subject = 'OOH Earth removal request';
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
}
