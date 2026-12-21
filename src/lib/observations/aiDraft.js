import { MAX_NAME_CHARS, MAX_NOTE_CHARS, MAX_POSSIBLE_NAMES } from './limits.js';
import { neutraliseAiPollutionText } from './neutralText.js';
import { WILDLIFE_GROUPS } from './taxonomy.js';

// AI draft vs publication review. These are DIFFERENT things and the UI says so:
//   - an AI suggestion is a draft the contributor may use or ignore, labelled "Suggested by AI.
//     Not verified."; it is never copied into a contributor field automatically;
//   - moderation approval means "eligible for publication"; it does not verify a species or a
//     substance.
// This module is a MOCK: deterministic, no network, no model call, no cost.
export const AI_LABEL = 'Suggested by AI. Not verified.';
export const AI_CONFIDENCE_NOTE =
  'Simulated: no model is called. This confidence is a fixed demo value and is not calibrated.';
export const APPROVAL_LABEL =
  'Approval by a moderator means this entry may be shown. It does not confirm a species or what a substance is.';

const OUTCOMES = ['suggested', 'uncertain', 'not_identified'];
const GROUP_VALUES = WILDLIFE_GROUPS.map((g) => g.value);

/** Mock wildlife suggestion. Deterministic from the photo id so tests are stable. */
export function mockSuggestWildlife({ photoId }) {
  if (!photoId) throw new Error('Choose one photo first.');
  const mode = [...String(photoId)].reduce((n, c) => n + c.charCodeAt(0), 0) % 3;
  if (mode === 0)
    return {
      outcome: 'suggested',
      group: 'birds',
      possible_names: ['Small songbird'],
      draft_text: 'A small bird perched on a branch.',
      source: 'mock',
    };
  if (mode === 1)
    return {
      outcome: 'uncertain',
      group: 'unknown',
      possible_names: [],
      draft_text: 'Something small is visible; it is not clear what it is.',
      source: 'mock',
    };
  return {
    outcome: 'not_identified',
    group: 'unknown',
    possible_names: [],
    draft_text: '',
    source: 'mock',
  };
}

/** Mock pollution description (neutral by construction, and screened again on the way in). */
export function mockDescribePollution({ photoId }) {
  if (!photoId) throw new Error('Choose one photo first.');
  return {
    outcome: 'suggested',
    group: null,
    possible_names: [],
    draft_text: 'Some items are visible on the ground next to a path.',
    source: 'mock',
  };
}

/**
 * Validate whatever a model (or mock) returned before the UI may show it. Unknown keys are
 * dropped, strings are clamped, and an unrecognised outcome becomes `uncertain`.
 */
export function normaliseAiSuggestion(domain, raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const outcome = OUTCOMES.includes(o.outcome) ? o.outcome : 'uncertain';
  const names = Array.isArray(o.possible_names) ? o.possible_names : [];
  const possible_names =
    domain === 'wildlife'
      ? names
          .filter((n) => typeof n === 'string' && n.trim())
          .slice(0, MAX_POSSIBLE_NAMES)
          .map((n) => n.trim().slice(0, MAX_NAME_CHARS))
      : [];
  let draft_text = typeof o.draft_text === 'string' ? o.draft_text.slice(0, MAX_NOTE_CHARS) : '';
  let neutralised = false;
  if (domain === 'pollution') {
    const r = neutraliseAiPollutionText(draft_text);
    draft_text = r.text;
    neutralised = r.replaced;
  }
  const group = domain === 'wildlife' && GROUP_VALUES.includes(o.group) ? o.group : null;
  return {
    outcome,
    group,
    possible_names,
    draft_text,
    neutralised,
    source: o.source === 'mock' ? 'mock' : 'unknown',
    label: AI_LABEL,
    confidence_note: AI_CONFIDENCE_NOTE,
  };
}
