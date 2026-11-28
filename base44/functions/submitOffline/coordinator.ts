// At most one record per submission, using only what Base44 documents.
//
// Base44 has no unique constraints or transactions and promises nothing about how fresh a read
// is. It does document one conditional write: updateMany() whose query names a single record
// `id` as a plain value, with conditions that are re-checked at the moment of the write
// (docs.base44.com/developers/backend/resources/entities/entity-schemas).
//
// A fixed set of coordinator rows is created once, and their ids are configuration. A
// submission key always maps to the same row, so nothing is ever looked up or created to find
// the coordinator. A claim is written with `{ id, version }` as the condition: if the read it
// was based on was stale, the write does not apply. Therefore, whatever reads return, only one
// caller can add an entry for a key while none exists, and only that caller creates the record.
//
// An entry is removed only by the claimant that holds it, and only when it certainly created
// nothing. No expiry removes a claim: after the hold, callers are told the outcome is
// unconfirmed, and creating again needs a new submission made by the person.

// Longer than the platform's 5 minute function limit.
export const LEASE_MS = 6 * 60 * 1000;
// Completed entries are dropped after this long to bound row size. A later replay then relies
// on the record lookup alone.
export const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
// Rows stay small. When one fills up, its oldest completed entries make room early, but never
// ones newer than this. Claims are never evicted.
export const MAX_ENTRIES = 500;
export const MIN_KEPT_MS = 24 * 60 * 60 * 1000;
const WRITE_ATTEMPTS = 12;
// Refusals that mean the platform did not write the record.
const NOT_WRITTEN = new Set([400, 401, 403, 413, 422, 429]);

export type Entry = {
  s: 'claimed' | 'done';
  t: string; // claimant token
  at: number;
  h: string; // payload hash
  r?: string; // record id
};

type Deps = {
  slots: any; // service-role SubmissionSlot
  slotIds: string[];
  lookup: any; // service-role target entity
  create: (payload: Record<string, unknown>) => Promise<any>; // caller-scoped create
  now: () => number;
  sleep?: (ms: number) => Promise<unknown>;
  token?: () => string;
};

export type Outcome =
  | { kind: 'created'; record: any }
  | { kind: 'duplicate'; recordId: string }
  | { kind: 'pending'; retryAfterMs: number }
  | { kind: 'unconfirmed' }
  | { kind: 'rejected'; status: 400 | 401 | 403 | 409 | 413 | 422 | 429; code: string }
  | { kind: 'unavailable'; code: string }
  | { kind: 'unknown' };

export async function sha256Hex(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stable(record[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export const payloadHash = (payload: Record<string, unknown>) => sha256Hex(stable(payload));

export function statusOf(error: unknown): number {
  const e = error as any;
  return Number(e?.status ?? e?.response?.status ?? 0);
}

// A signed-in submission is bound to its account. Anonymous callers cannot be told apart, so
// their submission is bound to its exact content as well: knowing someone's operation id,
// without the content, reaches neither their entry nor their record.
export const submissionKey = (
  entityType: string,
  ownerId: string,
  operationId: string,
  hash: string,
) =>
  sha256Hex(
    JSON.stringify([entityType, ownerId, operationId, ownerId === 'anonymous' ? hash : '']),
  );

const slotFor = (key: string, ids: string[]) => ids[parseInt(key.slice(0, 8), 16) % ids.length];

// The fields that identify what was submitted, compared before an existing record is accepted.
const CONTENT = ['title', 'type', 'lat', 'lng', 'address', 'notes', 'image_url', 'location_id'];

function belongsTo(record: any, ownerId: string) {
  const owner = record?.created_by_id;
  return ownerId === 'anonymous' ? !owner || owner === 'anonymous' : owner === ownerId;
}

const blank = (field: string, value: unknown) =>
  value === undefined || value === null || value === '' || (field === 'type' && value === 'other');
const REQUIRED: Record<string, string[]> = {
  Location: ['lat', 'lng'],
  FieldCheck: ['location_id'],
};

// A signed-in caller's record is already theirs; what they sent must agree with it. Anonymous
// callers are indistinguishable, so they must present the whole content: every field the
// record holds, not only the fields they chose to send.
function sameContent(record: any, payload: Record<string, unknown>, exact: boolean) {
  return CONTENT.every((field) => {
    const [stored, sent] = [record[field], payload[field]];
    if (blank(field, stored) && blank(field, sent)) return true;
    if (!exact && (sent === undefined || stored === undefined)) return true;
    return stable(stored) === stable(sent);
  });
}

class Misconfigured extends Error {}

export async function submitCoordinated(
  deps: Deps,
  input: {
    operationId: string;
    entityType: string;
    ownerId: string;
    payload: Record<string, unknown>;
  },
): Promise<Outcome> {
  const { slots, slotIds, lookup, create, now } = deps;
  if (!slotIds.length) return { kind: 'unavailable', code: 'NOT_CONFIGURED' };
  const sleep = deps.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const hash = await payloadHash(input.payload);
  const key = await submissionKey(input.entityType, input.ownerId, input.operationId, hash);
  const slotId = slotFor(key, slotIds);
  const mine = (deps.token ?? (() => crypto.randomUUID()))();

  // Applies `change` to the row if it is still at the version that was read. `change` returns
  // false to leave the row alone, or 'stale' when the read cannot be current and must be
  // repeated. Returns the entry the decision was based on or wrote.
  async function edit(
    change: (entries: Record<string, Entry>) => boolean | 'stale',
  ): Promise<{ applied: boolean; settled: boolean; entry?: Entry }> {
    for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt++) {
      const row = (await slots.filter({ id: slotId }, '-created_date', 1))?.[0];
      if (!row) throw new Error('coordinator row unavailable');
      // The configured list must be the one the rows were created for: a changed, reordered or
      // repeated list would send a key to a different row, so nothing is written under it.
      if (row.position !== slotIds.indexOf(slotId) || row.total !== slotIds.length)
        throw new Misconfigured();
      const entries: Record<string, Entry> = JSON.parse(row.entries || '{}');
      const decision = change(entries);
      if (decision === false) return { applied: false, settled: true, entry: entries[key] };
      if (decision === 'stale') {
        await sleep(20 + Math.floor(Math.random() * 40) * (attempt + 1));
        continue;
      }
      const result = await slots.updateMany(
        { id: slotId, version: row.version },
        { $set: { version: row.version + 1, entries: JSON.stringify(entries) } },
      );
      if (result?.updated === 1) return { applied: true, settled: true, entry: entries[key] };
      await sleep(20 + Math.floor(Math.random() * 40) * (attempt + 1));
    }
    return { applied: false, settled: false };
  }

  // A holder knows its claim exists, so a read without it is stale.
  const complete = (recordId: string, token: string) =>
    edit((entries) => {
      if (entries[key]?.s === 'done') return false;
      if (entries[key]?.t !== token) return 'stale';
      entries[key] = { s: 'done', t: token, at: now(), h: hash, r: recordId };
      return true;
    });
  // Only ever called before create, or after a definite refusal.
  const release = () =>
    edit((entries) => {
      if (entries[key]?.s !== 'claimed' || entries[key].t !== mine) return 'stale';
      delete entries[key];
      return true;
    });
  const anonymous = input.ownerId === 'anonymous';
  const written = async () => {
    if (
      anonymous &&
      !(REQUIRED[input.entityType] ?? []).every((f) => input.payload[f] !== undefined)
    )
      return undefined;
    // Narrowed to the owner where possible, so other people's records cannot crowd it out.
    const query = anonymous
      ? { client_operation_id: input.operationId }
      : { client_operation_id: input.operationId, created_by_id: input.ownerId };
    return ((await lookup.filter(query, '-created_date', 100)) ?? []).find(
      (r: any) => belongsTo(r, input.ownerId) && sameContent(r, input.payload, anonymous),
    );
  };

  let claim;
  try {
    claim = await edit((entries) => {
      if (entries[key]) return false;
      const done = Object.entries(entries)
        .filter(([, entry]) => entry.s === 'done')
        .sort(([, a], [, b]) => a.at - b.at);
      let count = Object.keys(entries).length;
      for (const [other, entry] of done) {
        const age = now() - entry.at;
        if (age > RETENTION_MS || (count >= MAX_ENTRIES && age > MIN_KEPT_MS)) {
          delete entries[other];
          count--;
        }
      }
      if (Object.keys(entries).length >= MAX_ENTRIES) return false;
      entries[key] = { s: 'claimed', t: mine, at: now(), h: hash };
      return true;
    });
  } catch (error) {
    if (error instanceof Misconfigured) return { kind: 'unavailable', code: 'MISCONFIGURED' };
    // The claim may have been applied although the reply was lost. Nothing was created.
    await release().catch(() => null);
    return { kind: 'unknown' };
  }
  if (!claim.settled) return { kind: 'pending', retryAfterMs: 5000 };

  // Our own token in the row means our write applied, whatever the reply said.
  if (!claim.applied && !(claim.entry?.s === 'claimed' && claim.entry.t === mine)) {
    const held = claim.entry;
    if (!held) return { kind: 'unavailable', code: 'COORDINATOR_FULL' };
    if (held.h !== hash) return { kind: 'rejected', status: 409, code: 'PAYLOAD_MISMATCH' };
    if (held.s === 'done') return { kind: 'duplicate', recordId: held.r! };
    let found;
    try {
      found = await written();
    } catch {
      // Says nothing about whether it was written.
      return { kind: 'pending', retryAfterMs: 5000 };
    }
    if (found) {
      await complete(found.id, held.t).catch(() => null);
      return { kind: 'duplicate', recordId: found.id };
    }
    const age = now() - held.at;
    if (age < LEASE_MS) return { kind: 'pending', retryAfterMs: LEASE_MS - age };
    return { kind: 'unconfirmed' };
  }

  // This caller alone may create. First: was it written before it was ever coordinated?
  try {
    const existing = await written();
    if (existing) {
      await complete(existing.id, mine).catch(() => null);
      return { kind: 'duplicate', recordId: existing.id };
    }
  } catch {
    await release().catch(() => null);
    return { kind: 'unknown' };
  }

  let record: any;
  try {
    record = await create(input.payload);
  } catch (error) {
    const status = statusOf(error);
    if (NOT_WRITTEN.has(status)) {
      await release().catch(() => null);
      const code =
        status === 429
          ? 'RATE_LIMITED'
          : status === 401
            ? 'SIGN_IN_REQUIRED'
            : status === 403
              ? 'FORBIDDEN'
              : 'VALIDATION';
      return { kind: 'rejected', status: status as 400, code };
    }
    // It may or may not have been written. The claim stays.
    return { kind: 'unknown' };
  }
  // If this fails, a later attempt finds the record and completes the entry.
  await complete(record.id, mine).catch(() => null);
  return { kind: 'created', record };
}
