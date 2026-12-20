import { DOMAINS } from './taxonomy.js';

// Location protection.
//
// Public position policy per domain. WILDLIFE is hidden-only until an owner/ecology advisor
// approves a cell size (Phase 0 section 4); there is no "approximate" option to offer yet.
// POLLUTION defaults to a coarse grid cell because sites can be private property.
//   [OWNER TO CONFIRM] pollution cell size.
export const POSITION_POLICY = {
  wildlife: { allowed: ['hidden'], default: 'hidden', cellDeg: null },
  pollution: { allowed: ['approximate', 'hidden'], default: 'approximate', cellDeg: 0.01 },
};

const r6 = (n) => Math.round(n * 1e6) / 1e6;

export function validateCoordinates(lat, lng) {
  // Plain decimal numbers only: Number() alone would accept '0x10', '1e1' and similar.
  const num = (v) => (typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(v) ? Number(v) : v);
  const a = num(lat);
  const b = num(lng);
  if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b))
    return { ok: false, error: 'Enter a latitude and longitude as numbers.' };
  if (a < -90 || a > 90) return { ok: false, error: 'Latitude must be between -90 and 90.' };
  if (b < -180 || b > 180) return { ok: false, error: 'Longitude must be between -180 and 180.' };
  return { ok: true, lat: a, lng: b };
}

/**
 * Fixed grid cell containing the point. The public position is the cell CENTRE, so every point in
 * the cell maps to the same output: no per-record random offset that repeated queries could
 * average away, and no naive decimal rounding of the exact point.
 */
export function gridCell(lat, lng, cellDeg) {
  if (!(cellDeg > 0)) throw new Error('A positive cell size is required.');
  // Clamp so the poles and the antimeridian stay inside a valid cell.
  const row = Math.min(Math.floor((lat + 90) / cellDeg), Math.ceil(180 / cellDeg) - 1);
  const col = Math.min(Math.floor((lng + 180) / cellDeg), Math.ceil(360 / cellDeg) - 1);
  const centerLat = r6(-90 + (row + 0.5) * cellDeg);
  const centerLng = r6(-180 + (col + 0.5) * cellDeg);
  const mPerDegLat = 111_320;
  const nsM = Math.round(cellDeg * mPerDegLat);
  const ewM = Math.round(
    cellDeg * mPerDegLat * Math.max(Math.cos((centerLat * Math.PI) / 180), 0.01),
  );
  return {
    cell_id: `g${cellDeg}:${row}:${col}`,
    cell_deg: cellDeg,
    lat: centerLat,
    lng: centerLng,
    size_m: { north_south: nsM, east_west: ewM },
    uncertainty_m: Math.round(Math.hypot(nsM, ewM) / 2), // centre to corner
  };
}

/** The position a contributor may actually get. Unknown or disallowed requests fall back safely. */
export function resolvePublicPosition(domain, requested) {
  if (!DOMAINS.includes(domain)) throw new Error('Unknown domain.');
  const p = POSITION_POLICY[domain];
  return p.allowed.includes(requested) ? requested : p.default;
}

/** Derive the stored public cell (or null when hidden). Server-side in a real build. */
export function derivePublicCell(domain, publicPosition, lat, lng) {
  if (publicPosition !== 'approximate') return null;
  const { cellDeg } = POSITION_POLICY[domain];
  if (!cellDeg) return null; // policy not approved: stay hidden
  return gridCell(lat, lng, cellDeg);
}
