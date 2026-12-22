import { MAX_NOTE_CHARS } from './limits.js';

// Pollution observations describe what is VISIBLE. They never infer toxicity, composition, a
// cause, a source, a responsible party or a legal conclusion. This is a conservative,
// wording-level screen, not proof that text is accurate or safe.
const BLAME_PATTERNS = [
  /\btoxic\b/i,
  /\bpoison(ous|ed)?\b/i,
  /\bcarcinogen/i,
  /\bhazardous\b/i,
  /\bdangerous (chemical|substance)s?\b/i,
  /\bcontaminat(ed|ion)\b/i,
  /\bunsafe to (drink|touch|breathe)\b/i,
  /\bcaused by\b/i,
  /\bdue to\b/i,
  /\bresponsible for\b/i,
  /\bdumped by\b/i,
  /\bleaked from\b/i,
  /\bblame\b/i,
  /\billegal(ly)?\b/i,
  /\bviolat(ion|ing|es)\b/i,
  /\bcriminal\b/i,
  /\bnegligen(ce|t)\b/i,
  /\b(sewage|oil|petrol|diesel|chemical|acid|pesticide|asbestos)\b/i, // composition claims from sight alone
];

export const NEUTRAL_FALLBACK =
  'A contributor reported something visible at this place. What it is and where it came from are not known.';

export function screenPollutionText(text) {
  const t = String(text ?? '');
  const flags = BLAME_PATTERNS.filter((re) => re.test(t)).map((re) => re.source);
  return { flagged: flags.length > 0, flags };
}

/** For AI-drafted text: anything flagged is replaced entirely, never partially redacted. */
export function neutraliseAiPollutionText(text) {
  const t = String(text ?? '').slice(0, MAX_NOTE_CHARS);
  const { flagged } = screenPollutionText(t);
  return flagged || !t.trim()
    ? { text: NEUTRAL_FALLBACK, replaced: true }
    : { text: t, replaced: false };
}
