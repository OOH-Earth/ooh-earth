import { MAX_DRAFT_BYTES, MAX_DRAFTS_PER_OWNER } from './limits.js';
import { looksLikeCoordinates } from './mockBackend.js';

// Safe draft recovery. Drafts hold TEXT and choices only, never photo bytes: photos are re-added
// on recovery. Each draft belongs to one owner; another account (or a signed-out visitor) on the
// same device cannot list, read, or overwrite it.
// Drafts NEVER hold coordinates: the position fields are not stored, so nothing exact survives
// sign-out or sits in localStorage. The contributor re-enters the position when resuming.
// A note that looks like it contains coordinates is not stored either.
const KEY = 'ooh_obs_drafts_v1';
const ALLOWED = [
  'id',
  'domain',
  'client_operation_id',
  'category',
  'note',
  'observed_at',
  'publication_permission',
  'requested_position',
  'photo_meta',
  'ai_used',
  'contributor_reviewed',
  'saved_at',
];

function read(storage) {
  try {
    const parsed = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(parsed)
      ? parsed.filter((d) => d && typeof d.owner === 'string' && typeof d.id === 'string')
      : [];
  } catch {
    return []; // corrupt storage must not crash the app or leak partial data
  }
}

function write(storage, rows) {
  try {
    storage.setItem(KEY, JSON.stringify(rows));
    return { ok: true };
  } catch {
    return { ok: false, error: 'storage_unavailable' };
  }
}

// Reading localStorage can itself throw (blocked storage, some privacy modes, sandboxed frames).
// Null storage is handled by read()/write(): lists are empty and saves report storage_unavailable.
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createDraftStore(storage = defaultStorage()) {
  const guard = (owner) => typeof owner === 'string' && owner.length > 0;
  return {
    list(owner) {
      if (!guard(owner)) return [];
      return read(storage)
        .filter((d) => d.owner === owner)
        .sort((a, b) => (b.saved_at ?? 0) - (a.saved_at ?? 0));
    },
    get(owner, id) {
      return this.list(owner).find((d) => d.id === id) ?? null;
    },
    save(owner, draft, now = Date.now()) {
      if (!guard(owner)) return { ok: false, error: 'auth_required' };
      const clean = { owner, saved_at: now };
      for (const k of ALLOWED) if (k in draft) clean[k] = draft[k];
      if (looksLikeCoordinates(clean.note)) clean.note = '';
      if (typeof clean.id !== 'string' || !clean.id) return { ok: false, error: 'invalid_draft' };
      if (JSON.stringify(clean).length > MAX_DRAFT_BYTES)
        return { ok: false, error: 'draft_too_large' };
      const rows = read(storage);
      const idx = rows.findIndex((d) => d.id === clean.id);
      if (idx >= 0 && rows[idx].owner !== owner) return { ok: false, error: 'forbidden' }; // never overwrite another owner's draft
      if (idx < 0 && rows.filter((d) => d.owner === owner).length >= MAX_DRAFTS_PER_OWNER)
        return { ok: false, error: 'too_many_drafts' };
      if (idx >= 0) rows[idx] = clean;
      else rows.push(clean);
      return write(storage, rows);
    },
    remove(owner, id) {
      if (!guard(owner)) return { ok: false, error: 'auth_required' };
      const rows = read(storage);
      return write(
        storage,
        rows.filter((d) => !(d.id === id && d.owner === owner)),
      );
    },
    /** Account deletion: drop everything this owner stored here. */
    purgeOwner(owner) {
      if (!guard(owner)) return { ok: false, error: 'auth_required' };
      return write(
        storage,
        read(storage).filter((d) => d.owner !== owner),
      );
    },
  };
}
