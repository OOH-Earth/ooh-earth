import { normaliseAiSuggestion } from './aiDraft.js';
import {
  MAX_NOTE_CHARS,
  MAX_OBSERVATIONS_PER_USER_PENDING,
  MAX_PHOTOS,
  MAX_PHOTO_BYTES,
} from './limits.js';
import { derivePublicCell, resolvePublicPosition, validateCoordinates } from './location.js';
import { screenPollutionText } from './neutralText.js';
import { PUBLICATION_PERMISSIONS, DOMAINS, categoriesFor } from './taxonomy.js';

// MOCK of the server side. In a real build every rule below lives in Base44 entities (RLS and
// field-level write rules) and functions, and must be PROVEN on the sandbox app before anyone
// relies on it. Here it is an in-memory stand-in so the UI and the rules can be developed and
// tested with no entity, function, upload or paid call.
//
// The separation is structural, not a security boundary: exact coordinates live in a separate
// store that no list/projection function reads, and every public output goes through
// toPublicProjection(), which whitelists fields.

export class ObservationError extends Error {
  /** @param {string} code */
  constructor(code, message) {
    super(message || code);
    this.code = code;
  }
}

const MODERATOR_ROLES = ['admin', 'moderator'];
const STATUSES = ['approved', 'rejected', 'removed'];

// Text that looks like a coordinate pair or a what3words-style address would defeat location
// hiding if it were published verbatim.
// Detection can never be complete, so it is only a second line of defence: wildlife free text is
// never published at all (see toPublicProjection). For pollution, anything that reads like a
// coordinate is withheld; a false positive only means the note stays private, which is safe.
const COORD_IN_TEXT = new RegExp(
  [
    String.raw`-?\d{1,3}\.\d+\s*[,;/ ]\s*-?\d{1,3}\.\d+`, // decimal pair
    String.raw`-?\d{1,3}\.\d{3,}\D{0,10}-?\d{1,3}\.\d{3,}`, // precise pair with words between
    String.raw`\b\d{1,3}(?:\.\d+)?\s*°`, // degrees
    String.raw`\b\d{1,3}(?:\.\d+)?\s*[NS]\b[\s,;]*\d{1,3}(?:\.\d+)?\s*[EW]\b`, // 51.5 N 0.1 W
    String.raw`\b\d{1,3}\s+\d{1,2}\s+\d{1,2}(?:\.\d+)?\s*[NS]\b`, // 40 42 46 N
    String.raw`\b[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,}`, // Plus Code
    String.raw`\/\/\/\w+\.\w+\.\w+`, // what3words style
  ].join('|'),
  'i',
);
export const looksLikeCoordinates = (t) => COORD_IN_TEXT.test(String(t ?? ''));

export function toOwnerView(r) {
  // The creator sees their own record, including pending state, but never exact coordinates here:
  // those come only from getMyPrivateLocation().
  return {
    id: r.id,
    domain: r.domain,
    status: r.status,
    category: r.category,
    note: r.note,
    observed_at: r.observed_at,
    publication_permission: r.publication_permission,
    public_position: r.public_position,
    public_cell: r.public_cell,
    photo_count: r.media.length,
    ai_suggestion: r.ai_suggestion,
    contributor_reviewed: r.contributor_reviewed,
    wording_review: r.wording_review,
    created_date: r.created_date,
  };
}

// Strict whitelist. Add a field here only after deciding it is safe to publish.
export function toPublicProjection(r) {
  // Free text is never public in either domain: words can give away a nest, a den, an address or a
  // private property even when no coordinate appears. A moderator-approved public note would be a
  // separate, explicit field (not built). The owner still sees their own text.
  const noteWithheld = !!r.note;
  return {
    id: r.id,
    domain: r.domain,
    category: r.category,
    note: noteWithheld ? '' : r.note,
    note_withheld: noteWithheld,
    observed_at: r.observed_at,
    public_position: r.public_position,
    public_cell: r.public_position === 'approximate' ? r.public_cell : null,
    photo_count: r.media.length,
    ai_assisted: !!r.ai_suggestion,
    ai_label: r.ai_suggestion ? r.ai_suggestion.label : null,
  };
}

/**
 * @param {{ now?: () => number, idGen?: () => string }} [opts]
 */
export function createMockBackend({ now = () => Date.now(), idGen } = {}) {
  let seq = 0;
  const nextId = idGen || (() => `obs_${++seq}`);
  /** @type {Map<string, any>} */ const observations = new Map();
  /** @type {Map<string, any>} */ const privateLocations = new Map(); // separate store, never listed
  /** @type {Map<string, string>} */ const opIndex = new Map(); // `${userId}|${op}` -> id
  /** @type {string|null} */ let sessionUserId = null; // see switchUser()
  /** @type {Map<string, string>} */ const failures = new Map();

  const takeFailure = (op) => {
    const code = failures.get(op);
    if (code) {
      failures.delete(op);
      throw new ObservationError(code);
    }
  };
  const requireUser = (ctx) => {
    if (!ctx || typeof ctx.userId !== 'string' || !ctx.userId)
      throw new ObservationError('auth_required');
  };
  const isModerator = (ctx) => !!ctx && MODERATOR_ROLES.includes(ctx.role);

  return {
    /** Test hook: make the next call to `op` fail with `code` (simulates network/server failure). */
    failNext(op, code = 'server_error') {
      failures.set(op, code);
    },

    submit(ctx, domain, payload) {
      takeFailure('submit');
      requireUser(ctx);
      if (!DOMAINS.includes(domain)) throw new ObservationError('invalid_domain');
      const p = payload && typeof payload === 'object' ? payload : {};

      const op = typeof p.client_operation_id === 'string' ? p.client_operation_id : '';
      if (!op || op.length > 80) throw new ObservationError('invalid_operation_id');
      const existing = opIndex.get(`${ctx.userId}|${op}`);
      if (existing) return toOwnerView(observations.get(existing)); // idempotent per user

      if (!categoriesFor(domain).some((c) => c.value === p.category))
        throw new ObservationError('invalid_category');
      const note = typeof p.note === 'string' ? p.note : '';
      if (note.length > MAX_NOTE_CHARS) throw new ObservationError('note_too_long');
      const photos = Array.isArray(p.photos) ? p.photos : [];
      if (photos.length < 1) throw new ObservationError('photo_required');
      if (photos.length > MAX_PHOTOS) throw new ObservationError('too_many_photos');
      if (
        photos.some(
          (x) => !x || typeof x.id !== 'string' || !(x.size > 0) || x.size > MAX_PHOTO_BYTES,
        )
      )
        throw new ObservationError('invalid_photo');
      const c = validateCoordinates(p.position?.lat, p.position?.lng);
      if (!c.ok) throw new ObservationError('invalid_position');
      const permission = p.publication_permission ?? 'private';
      if (!PUBLICATION_PERMISSIONS.some((x) => x.value === permission))
        throw new ObservationError('invalid_permission');
      let observedAt = now();
      if (p.observed_at != null) {
        const t = Date.parse(p.observed_at);
        if (!Number.isFinite(t) || t > now() + 86_400_000)
          throw new ObservationError('invalid_observed_at');
        observedAt = t;
      }

      let ai = null;
      if (p.ai) {
        // An AI suggestion may be attached only if the contributor says they reviewed their entry.
        if (p.contributor_reviewed !== true) throw new ObservationError('review_required');
        ai = normaliseAiSuggestion(domain, p.ai);
      }

      let mine = 0;
      for (const r of observations.values())
        if (r.created_by_id === ctx.userId && r.status === 'pending') mine += 1;
      if (mine >= MAX_OBSERVATIONS_PER_USER_PENDING) throw new ObservationError('too_many_pending');

      // Everything privileged is decided HERE, never taken from the payload: status, public
      // position, the public cell, ownership, review state.
      const publicPosition = resolvePublicPosition(domain, p.requested_position);
      const id = nextId();
      const record = {
        id,
        domain,
        status: 'pending',
        created_by_id: ctx.userId,
        created_date: new Date(now()).toISOString(),
        category: p.category,
        note,
        observed_at: new Date(observedAt).toISOString(),
        publication_permission: permission,
        public_position: publicPosition,
        public_cell: derivePublicCell(domain, publicPosition, c.lat, c.lng),
        media: photos.map((x) => ({ id: x.id, review_state: 'pending' })),
        ai_suggestion: ai,
        contributor_reviewed: p.contributor_reviewed === true,
        wording_review: domain === 'pollution' && screenPollutionText(note).flagged,
        client_operation_id: op,
      };
      observations.set(id, record);
      privateLocations.set(id, { observation_id: id, lat: c.lat, lng: c.lng });
      opIndex.set(`${ctx.userId}|${op}`, id);
      return toOwnerView(record);
    },

    listPublic(domain) {
      takeFailure('listPublic');
      return [...observations.values()]
        .filter(
          (r) =>
            r.domain === domain &&
            r.status === 'approved' &&
            r.publication_permission === 'display',
        )
        .map(toPublicProjection);
    },

    listMine(ctx, domain) {
      takeFailure('listMine');
      requireUser(ctx);
      return [...observations.values()]
        .filter(
          (r) => r.domain === domain && r.created_by_id === ctx.userId && r.status !== 'removed',
        )
        .map(toOwnerView);
    },

    /** Exact coordinates: the creator or a moderator only. */
    getPrivateLocation(ctx, id) {
      takeFailure('getPrivateLocation');
      requireUser(ctx);
      const r = observations.get(id);
      if (!r) throw new ObservationError('not_found');
      if (r.created_by_id !== ctx.userId && !isModerator(ctx))
        throw new ObservationError('forbidden');
      const loc = privateLocations.get(id);
      return { lat: loc.lat, lng: loc.lng };
    },

    /** Creators may edit the note of their own PENDING record; nothing privileged. */
    update(ctx, id, patch) {
      takeFailure('update');
      requireUser(ctx);
      const r = observations.get(id);
      if (!r) throw new ObservationError('not_found');
      if (r.created_by_id !== ctx.userId) throw new ObservationError('forbidden');
      if (r.status !== 'pending') throw new ObservationError('not_editable');
      const keys = Object.keys(patch || {});
      if (keys.some((k) => k !== 'note')) throw new ObservationError('forbidden_field');
      if (typeof patch.note !== 'string' || patch.note.length > MAX_NOTE_CHARS)
        throw new ObservationError('note_too_long');
      r.note = patch.note;
      if (r.domain === 'pollution') r.wording_review = screenPollutionText(patch.note).flagged;
      return toOwnerView(r);
    },

    moderate(ctx, id, decision) {
      takeFailure('moderate');
      requireUser(ctx);
      if (!isModerator(ctx)) throw new ObservationError('forbidden');
      if (!STATUSES.includes(decision)) throw new ObservationError('invalid_decision');
      const r = observations.get(id);
      if (!r) throw new ObservationError('not_found');
      r.status = decision;
      return toOwnerView(r);
    },

    /** Account deletion: remove everything this user created, including private locations. */
    deleteMyData(ctx) {
      takeFailure('deleteMyData');
      requireUser(ctx);
      let n = 0;
      for (const [id, r] of [...observations]) {
        if (r.created_by_id !== ctx.userId) continue;
        observations.delete(id);
        privateLocations.delete(id);
        n += 1;
      }
      for (const k of [...opIndex.keys()]) if (k.startsWith(`${ctx.userId}|`)) opIndex.delete(k);
      return { deleted: n };
    },

    /**
     * Session boundary: tell the mock which user is signed in (null = signed out). When the user
     * changes or signs out, everything the PREVIOUS user created here (including their exact
     * coordinates) is dropped, so a signed-out tab's memory holds none of it. Demo data only.
     */
    switchUser(userId) {
      const next = userId ? String(userId) : null;
      if (sessionUserId && sessionUserId !== next) {
        for (const [id, r] of [...observations]) {
          if (r.created_by_id !== sessionUserId) continue;
          observations.delete(id);
          privateLocations.delete(id);
        }
        for (const k of [...opIndex.keys()])
          if (k.startsWith(`${sessionUserId}|`)) opIndex.delete(k);
      }
      sessionUserId = next;
    },

    /** Test-only inspection of the private store size (never exposed by the UI). */
    _privateCount: () => privateLocations.size,
  };
}
