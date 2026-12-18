# Themes

Three visible choices, in this order: **Light**, **Dark**, **Matrix** (`src/lib/themes.js`).

| Saved preference (`localStorage["ooh-theme"]`) | Opens as |
| --- | --- |
| none (first-time visitor) | Light |
| `light`, `dark`, `matrix` | the same |
| `offwhite` (earlier light theme) | Light |
| `beta`, `crafty`, `guild` (earlier themes) | Dark |
| anything else | Light |

The saved value is never rewritten on load, so a preference survives a revert. Light is the default only when nothing is saved. `index.html` repeats the mapping so the first paint matches.

Contrast rules live in `src/index.css`. Low-opacity text utilities are floored per theme, neon labels are mixed toward the text side, and the map attribution has a theme-aware pill. `e2e/themes.spec.ts` checks every theme for contrast, error, selected and focus states.
