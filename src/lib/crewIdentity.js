// Crew emblem + "First Perspective" medal — device-local creative identity.
//
// Everything here is cosmetic and stored ONLY in this browser (localStorage).
// It is personal progress, not a verified public achievement: nothing is sent to
// a server, nothing is shown to other people, and no privileged access, money or
// trusted status may ever be derived from it.

export const STORAGE_KEY = 'ooh-crew-v1';
export const MEDAL_ID = 'firstPerspective';
export const MEDAL_NAME = 'First Perspective';
export const NAME_MAX = 24;

export const SHAPES = [
  { id: 'hex', label: 'Hexagon' },
  { id: 'octagon', label: 'Octagon' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'circle', label: 'Circle' },
  { id: 'chevron', label: 'Chevron' },
];

// `locked: true` patterns need the medal. Everything else is always available.
export const PATTERNS = [
  { id: 'grid', label: 'Grid' },
  { id: 'scan', label: 'Scanlines' },
  { id: 'rings', label: 'Rings' },
  { id: 'bracket', label: 'Brackets' },
  { id: 'meridian', label: 'Meridian', locked: true },
];

// Curated, Matrix-compatible colours. No free colour input.
export const COLORS = [
  { id: 'green', label: 'Signal green', value: '#00ff55' },
  { id: 'magenta', label: 'Flare magenta', value: '#ff00c8' },
  { id: 'cyan', label: 'Cold cyan', value: '#19e6ff' },
  { id: 'white', label: 'Paper white', value: '#f2f2f2' },
];

export const DEFAULT_EMBLEM = { shape: 'hex', pattern: 'grid', color: 'green', name: '' };

const ids = (list) => list.map((x) => x.id);

export function isPatternUnlocked(patternId, medals) {
  const p = PATTERNS.find((x) => x.id === patternId);
  if (!p) return false;
  return !p.locked || !!medals?.[MEDAL_ID];
}

// Turn anything (including tampered storage) into a safe emblem spec.
export function sanitizeEmblem(input, medals) {
  const e = input && typeof input === 'object' ? input : {};
  const shape = ids(SHAPES).includes(e.shape) ? e.shape : DEFAULT_EMBLEM.shape;
  const color = ids(COLORS).includes(e.color) ? e.color : DEFAULT_EMBLEM.color;
  const pattern =
    ids(PATTERNS).includes(e.pattern) && isPatternUnlocked(e.pattern, medals)
      ? e.pattern
      : DEFAULT_EMBLEM.pattern;
  // Plain text only: strip control characters and angle brackets, cap the length.
  // Not trimmed here: this runs on every keystroke, so a trailing space must survive
  // (display code trims).
  const name =
    typeof e.name === 'string'
      ? Array.from(e.name.replace(/[\u0000-\u001f\u007f<>]/g, ''))
          .slice(0, NAME_MAX)
          .join('')
      : '';
  return { shape, pattern, color, name };
}

export function sanitizeMedals(input) {
  const m = input && typeof input === 'object' ? input : {};
  const at = m[MEDAL_ID];
  return typeof at === 'string' && !Number.isNaN(Date.parse(at)) ? { [MEDAL_ID]: at } : {};
}

export function emptyState() {
  return { v: 1, emblem: { ...DEFAULT_EMBLEM }, medals: {} };
}

export function sanitizeState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const medals = sanitizeMedals(s.medals);
  return { v: 1, emblem: sanitizeEmblem(s.emblem, medals), medals };
}

// Storage wrapper. `persisted` is false when the browser refuses to store.
let memory = null;

export function loadState() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { state: memory ? sanitizeState(memory) : emptyState(), persisted: false };
  }
  if (raw) {
    try {
      return { state: sanitizeState(JSON.parse(raw)), persisted: true };
    } catch {
      /* corrupt blob: storage works, start clean (the next save replaces it) */
    }
  }
  return { state: memory ? sanitizeState(memory) : emptyState(), persisted: true };
}

export function saveState(state) {
  const clean = sanitizeState(state);
  memory = clean;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return { state: clean, persisted: true };
  } catch {
    return { state: clean, persisted: false };
  }
}

// The only way a medal is granted: the practice map reported all three steps.
// Idempotent — a second completion never changes the first date.
export function awardFirstPerspective(state, completed, now = new Date()) {
  const s = sanitizeState(state);
  const done = completed && completed.select && completed.filter && completed.view;
  if (!done || s.medals[MEDAL_ID]) return s;
  return sanitizeState({ ...s, medals: { ...s.medals, [MEDAL_ID]: now.toISOString() } });
}

export function resetEmblem(state) {
  const s = sanitizeState(state);
  return { ...s, emblem: { ...DEFAULT_EMBLEM } };
}
