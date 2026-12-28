// Shared facts for the public legal pages. Plain JS so scripts/prerender-meta.mjs can import it.
//
// LEGAL_STATUS is 'draft' unless the build sets VITE_LEGAL_STATUS=final. A draft build labels every
// legal page "Draft for review — not effective terms" and tells search engines not to index it.
// A final build is only allowed once the owner has approved the wording AND the operator details
// below exist; until then the pages fail closed and say they are not available.
const env =
  (typeof import.meta !== 'undefined' && /** @type {any} */ (import.meta).env) ||
  (typeof process !== 'undefined' ? process.env : {}) ||
  {};

export const LEGAL_STATUS = env.VITE_LEGAL_STATUS === 'final' ? 'final' : 'draft';
export const DRAFT_LABEL = 'Draft for review — not effective terms';

// Whether the legal pages exist at all in this build. Ordinary builds must NOT expose unapproved
// drafts: they need VITE_LEGAL_PREVIEW=on (review builds) or an approved final build.
// src/App.jsx repeats this comparison literally so the draft chunks are left out of the bundle.
export const LEGAL_ROUTES_ENABLED = LEGAL_STATUS === 'final' || env.VITE_LEGAL_PREVIEW === 'on';

export const LEGAL_VERSION = '0.2';
export const LEGAL_DATE = '28 December 2026';
export const CONTACT_EMAIL = 'hello@ooh.earth';

// Controller/operator identity, as confirmed by the owner on 2026-12-24: David Sidhom personally
// operates the project and handles hello@ooh.earth. The country comes from earlier owner facts
// (operating from Thailand) and the owner still has to confirm that public description, so
// countryConfirmed stays false and blocks a final build. No address, visa or incorporation claim.
export const OPERATOR = {
  name: 'David Sidhom',
  role: 'founder and operator',
  country: 'TH',
  countryConfirmed: false,
};

// Decisions that must be made by the owner before wording can be final. A final build requires
// each to hold a recognised value, not merely a non-empty one.
export const LEGAL_DECISIONS = {
  contributorLicence: null, // 'A' (contributor keeps copyright, limited permission) | 'B' (CC BY-SA 4.0)
  retentionSet: false,
  lawfulBasisSet: false,
  operatorContactSet: false,
  handlingCommitmentsSet: false,
  professionalReviewDone: false,
  aiTrainingDecided: false,
  trackingDecided: false,
  agePolicyDecided: false,
  paymentsResolved: false,
  outreachConfirmed: false,
  accountDeletionResolved: false,
};
// The exact wording version the owner approved. Must equal LEGAL_VERSION.
export const APPROVED_VERSION = null;

const PLACEHOLDER =
  /^(tbc|tbd|todo|n\/?a|none|null|undefined|unknown|placeholder|example|sample|test|lorem|xx+|name|your name|company|operator|owner)\b|[[\]<>{}]|\.\.\.|^\s*$/i;

/** Problems with an operator object. Pure, so it can be tested with arbitrary input. */
export function operatorProblems(op) {
  const problems = [];
  if (!op || typeof op !== 'object') return ['Operator not set'];
  const name = typeof op.name === 'string' ? op.name.trim() : '';
  if (name.length < 3 || !/\s/.test(name) || PLACEHOLDER.test(name))
    problems.push('Operator name is missing or looks like a placeholder');
  const country = typeof op.country === 'string' ? op.country.trim().toUpperCase() : '';
  let validCountry = false;
  if (/^[A-Z]{2}$/.test(country)) {
    try {
      const label = new Intl.DisplayNames(['en'], { type: 'region' }).of(country);
      validCountry = !!label && label !== country && !/unknown/i.test(label);
    } catch {
      validCountry = false;
    }
  }
  if (!validCountry) problems.push('Operator country is not a valid ISO 3166 code');
  if (op.countryConfirmed !== true) problems.push('Operator country not confirmed by the owner');
  return problems;
}

export function countryName(code) {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(String(code).toUpperCase());
  } catch {
    return String(code);
  }
}

export function publicationBlockers(
  op = OPERATOR,
  decisions = LEGAL_DECISIONS,
  approved = APPROVED_VERSION,
) {
  const blockers = [...operatorProblems(op)];
  if (!['A', 'B'].includes(decisions?.contributorLicence))
    blockers.push('Contributor licence not chosen (A or B)');
  if (decisions?.retentionSet !== true) blockers.push('Retention by data category not decided');
  if (decisions?.lawfulBasisSet !== true)
    blockers.push('Lawful basis for each purpose not decided');
  if (decisions?.operatorContactSet !== true)
    blockers.push('Operator contact details not confirmed');
  if (decisions?.handlingCommitmentsSet !== true)
    blockers.push('Handling and response commitments not decided');
  if (decisions?.professionalReviewDone !== true)
    blockers.push('Professional legal review not done');
  if (decisions?.aiTrainingDecided !== true) blockers.push('Host AI training position not decided');
  if (decisions?.trackingDecided !== true) blockers.push('Visitor tracking cookies not decided');
  if (decisions?.agePolicyDecided !== true) blockers.push('Age policy not decided');
  if (decisions?.paymentsResolved !== true)
    blockers.push('Paid plan terms or checkout not resolved');
  if (decisions?.outreachConfirmed !== true) blockers.push('Outreach processing not confirmed');
  if (decisions?.accountDeletionResolved !== true)
    blockers.push('Account deletion wording and behaviour not reconciled');
  if (approved !== LEGAL_VERSION) blockers.push('Exact wording not approved by the owner');
  return blockers;
}

/** True only for a final build with every blocker cleared. Drives noindex, banner and fail-closed. */
export function isPublishable(status = LEGAL_STATUS, blockers = publicationBlockers()) {
  return status === 'final' && blockers.length === 0;
}

/** Draft pages always render; a final build renders only when it is publishable. */
export function legalPagesAvailable(status = LEGAL_STATUS, blockers = publicationBlockers()) {
  return status !== 'final' || isPublishable(status, blockers);
}

/** Anything short of fully publishable is presented as a draft: visible banner, noindex. */
export const IS_DRAFT = !isPublishable();

export const LEGAL_PATHS = ['/privacy', '/terms', '/contributor-agreement', '/request-removal'];

export const REMOVAL_TYPES = [
  { value: 'own', label: 'Remove one of my contributions' },
  { value: 'privacy', label: 'A contribution shows me or my private information' },
  { value: 'rights', label: 'A contribution infringes my copyright or other rights' },
  { value: 'correction', label: 'A record is factually wrong' },
  { value: 'safety', label: 'A contribution shows a sensitive or unsafe location' },
  { value: 'underage', label: 'An account or contribution belongs to someone under 18' },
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
