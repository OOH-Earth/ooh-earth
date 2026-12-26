// One list of the app destinations people can be pointed to: the Home "Find a feature" control,
// the menu's flagged-sandbox entries and the guided start all read it, so they cannot drift.
// Internal routes only: every `to` must be a path registered in App.jsx (featureRegistry.test.js
// checks that), and nothing here reads user content or calls a service.
//
// Entries with `sandbox: true` exist only in a build with VITE_SANDBOX_WILDLIFE_POLLUTION=on and
// are always shown as a simulated preview. In any other build they are absent from every list.
import { sandboxEnabled } from './observations/config.js';

export const SANDBOX_LABEL = 'Simulated preview';

/** @typedef {{id:string,label:string,to:string,group:string,desc:string,aliases:string[],signIn?:boolean,sandbox?:boolean}} Feature */

/** @type {Feature[]} */
export const FEATURES = [
  {
    id: 'map',
    label: 'Field Atlas (Map)',
    to: '/map',
    group: 'Explore',
    desc: 'Browse documented advertising spots on a map, with filters.',
    aliases: ['map', 'atlas', 'locations', 'spots', 'billboards', 'explore', 'near me', 'globe'],
  },
  {
    id: 'adbusting',
    label: 'Adbusting',
    to: '/adbusting',
    group: 'Campaigns',
    desc: 'The adbusting campaign map: logged ad interventions and their locations.',
    aliases: ['adbust', 'adbusting', 'subvertising', 'billboard', 'takeover', 'campaign'],
  },
  {
    id: 'scanner',
    label: 'Ad Scanner',
    to: '/lab/scanner',
    group: 'Tools',
    desc: 'Photograph an advertisement to log it. Submissions go to moderators before they are public.',
    aliases: ['scan', 'scanner', 'photo', 'camera', 'identify', 'detect', 'upload', 'picture'],
  },
  {
    id: 'report',
    label: 'Field Report',
    to: '/report',
    group: 'Tools',
    desc: 'Log an advertising spot you found. Sign-in is needed to submit.',
    aliases: ['report', 'log', 'submit', 'file', 'add', 'new spot', 'adbust report'],
    signIn: true,
  },
  {
    id: 'graffiti',
    label: 'Graffiti',
    to: '/graffiti',
    group: 'Campaigns',
    desc: 'The street art and graffiti map.',
    aliases: ['graffiti', 'street art', 'mural', 'tags'],
  },
  {
    id: 'ecology',
    label: 'Ecology',
    to: '/ecology',
    group: 'Campaigns',
    desc: 'The ecology campaign map.',
    aliases: ['ecology', 'environment', 'nature', 'green'],
  },
  {
    id: 'rivers',
    label: 'Rivers',
    to: '/rivers',
    group: 'Campaigns',
    desc: 'The rivers campaign map.',
    aliases: ['rivers', 'water', 'waterways'],
  },
  {
    id: 'warzones',
    label: 'War Zones',
    to: '/warzones',
    group: 'Campaigns',
    desc: 'The war zones campaign map.',
    aliases: ['war', 'warzones', 'conflict'],
  },
  {
    id: 'channel',
    label: 'OOH·TV',
    to: '/channel',
    group: 'Explore',
    desc: 'The OOH Earth channel.',
    aliases: ['tv', 'channel', 'video', 'watch'],
  },
  {
    id: 'guides',
    label: 'Guides',
    to: '/guides',
    group: 'Learn',
    desc: 'How-to guides for field work.',
    aliases: ['guide', 'guides', 'help', 'how to', 'learn', 'tutorial'],
  },
  {
    id: 'about',
    label: 'About',
    to: '/about',
    group: 'Learn',
    desc: 'What OOH Earth is and who runs it.',
    aliases: ['about', 'mission', 'who', 'what is'],
  },
  {
    id: 'profile',
    label: 'Member Profile',
    to: '/operative',
    group: 'Account',
    desc: 'Your profile and field log. Sign-in needed.',
    aliases: ['profile', 'account', 'me', 'member', 'my reports'],
    signIn: true,
  },
  // --- Sandbox only. Simulated: no record is sent, saved or reviewed by anyone. -------------
  {
    id: 'wildlife',
    label: 'Wildlife',
    to: '/wildlife',
    group: 'Campaigns',
    desc: 'Try adding a wildlife observation. Nothing is sent or saved on a server.',
    aliases: ['wildlife', 'animals', 'birds', 'nature', 'species', 'observation'],
    sandbox: true,
  },
  {
    id: 'pollution',
    label: 'Pollution',
    to: '/pollution',
    group: 'Campaigns',
    desc: 'Try adding a pollution observation. Nothing is sent or saved on a server.',
    aliases: ['pollution', 'litter', 'waste', 'spill', 'sewage', 'observation'],
    sandbox: true,
  },
];

/** Features visible in this build. Pass `sandbox` explicitly in tests. */
export function visibleFeatures(sandbox = sandboxEnabled()) {
  return FEATURES.filter((f) => !f.sandbox || sandbox);
}

export const SANDBOX_FEATURES = FEATURES.filter((f) => f.sandbox);

const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Ranked matches for a typed query. Empty query returns nothing (the UI shows suggestions
 * instead). Scoring is deliberately simple: label prefix > label word > alias > description.
 * @param {string} query
 * @param {Feature[]} list
 * @param {number} [limit]
 */
export function searchFeatures(query, list, limit = 6) {
  const q = norm(query);
  if (!q) return [];
  const terms = q.split(' ');
  const scored = [];
  for (const f of list) {
    const label = norm(f.label);
    const aliases = f.aliases.map(norm);
    const desc = norm(f.desc);
    let total = 0;
    let ok = true;
    for (const t of terms) {
      let s = 0;
      if (label.startsWith(t)) s = 100;
      else if (label.split(' ').some((w) => w.startsWith(t))) s = 80;
      else if (aliases.some((a) => a === t)) s = 70;
      else if (aliases.some((a) => a.split(' ').some((w) => w.startsWith(t)) || a.includes(t)))
        s = 50;
      else if (t.length >= 3 && desc.includes(t)) s = 20;
      if (!s) {
        ok = false;
        break;
      }
      total += s;
    }
    if (ok) scored.push({ f, total });
  }
  scored.sort((a, b) => b.total - a.total || a.f.label.localeCompare(b.f.label));
  return scored.slice(0, limit).map((x) => x.f);
}

/** Suggestions shown before the person types: the core public features, in a fixed order. */
export function starterFeatures(list) {
  const order = ['map', 'adbusting', 'scanner', 'report', 'wildlife', 'pollution'];
  return order.map((id) => list.find((f) => f.id === id)).filter(Boolean);
}
