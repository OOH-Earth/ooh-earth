// Single source of truth for the three visible themes. Earlier themes (beta,
// crafty, guild) keep their CSS in index.css but are no longer selectable.
export const THEME_ORDER = ['light', 'dark', 'matrix'];
export const THEME_DEFAULT = 'light';
export const THEME_KEY = 'ooh-theme';
export const THEME_EVENT = 'ooh-theme-change';

// Nearest supported theme for a saved preference from an earlier build.
// index.html repeats this mapping so the first paint matches.
const LEGACY = { offwhite: 'light', beta: 'dark', crafty: 'dark', guild: 'dark' };

export function resolveTheme(stored) {
  if (THEME_ORDER.includes(stored)) return stored;
  return Object.hasOwn(LEGACY, stored) ? LEGACY[stored] : THEME_DEFAULT;
}

// The saved value is never rewritten on load, so a rollback keeps old choices.
export function readTheme() {
  try {
    return resolveTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return THEME_DEFAULT;
  }
}

export function applyTheme(theme) {
  const root = document.documentElement;
  root.classList.toggle('light', theme === 'light');
  root.classList.toggle('matrix', theme === 'matrix');
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage blocked: the choice lasts for this page */
  }
  applyTheme(theme);
}
