import { handleSubmitOffline } from '../submitOffline/handler.ts';
import { LEASE_MS, MAX_ENTRIES, MIN_KEPT_MS, RETENTION_MS } from '../submitOffline/coordinator.ts';

// The fake database models only what Base44 documents: no unique constraints, no transactions,
// and a single-record conditional updateMany applied atomically. Reads may be arbitrarily
// stale. Every call yields first, so concurrent handlers interleave.

const assert = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message);
};
const eq = (actual: unknown, expected: unknown, message: string) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    throw new Error(
      `${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
};
const tick = () => new Promise((resolve) => setTimeout(resolve, Math.random() * 2));

type Fault = 'none' | 'lose-response' | 'timeout-before' | number;
const SLOTS = ['slot-a', 'slot-b', 'slot-c', 'slot-d'];

function database({ staleness = 0 } = {}) {
  const tables: Record<string, any[]> = {
    Location: [],
    FieldCheck: [],
    SubmissionSlot: SLOTS.map((id, position) => ({
      id,
      position,
      total: SLOTS.length,
      version: 0,
      entries: '{}',
    })),
  };
  // Past versions of each table, so a read can be served from any of them.
  const past: Record<string, any[][]> = {};
  const remember = (name: string) => (past[name] ??= []).push(structuredClone(tables[name]));
  Object.keys(tables).forEach(remember);
  const state = {
    clock: 1_000_000,
    staleness,
    faults: [] as Fault[],
    slotFaults: [] as ('lose-response' | 'none')[],
    creates: 0,
    writes: [] as any[],
    slotCreates: 0,
  };
  let seq = 0;
  const matches = (row: any, query: Record<string, unknown>) =>
    Object.entries(query).every(([key, value]) => row[key] === value);
  const entity = (name: string, userId: string | null, service: boolean) => ({
    filter: async (query: Record<string, unknown>) => {
      await tick();
      const stale = Math.random() < state.staleness;
      const source = stale
        ? past[name][Math.floor(Math.random() * past[name].length)]
        : tables[name];
      return source
        .filter((row) => matches(row, query))
        .filter((row) => service || (userId && row.created_by_id === userId))
        .map((row) => ({ ...row }));
    },
    create: async (data: any) => {
      await tick();
      if (name === 'SubmissionSlot') state.slotCreates += 1;
      const fault: Fault = state.faults.shift() ?? 'none';
      if (typeof fault === 'number') throw Object.assign(new Error('refused'), { status: fault });
      if (fault === 'timeout-before') throw new Error('timeout');
      state.creates += 1;
      const row = { id: `${name}-${++seq}`, created_by_id: userId ?? 'anonymous', ...data };
      tables[name].push(row);
      remember(name);
      await tick();
      if (fault === 'lose-response') throw new Error('connection reset after commit');
      return { ...row };
    },
    updateMany: async (query: Record<string, unknown>, update: { $set: object }) => {
      await tick();
      state.writes.push(query);
      // Atomic for a plain single id: test and write with no await in between.
      const rows = tables[name].filter((row) => matches(row, query));
      rows.forEach((row) => Object.assign(row, update.$set));
      if (rows.length) remember(name);
      if (state.slotFaults.shift() === 'lose-response') throw new Error('reply lost');
      return { updated: rows.length };
    },
  });
  const client = (userId: string | null) => ({
    auth: {
      me: async () => {
        if (!userId) throw Object.assign(new Error('unauthenticated'), { status: 401 });
        return { id: userId };
      },
    },
    entities: new Proxy({}, { get: (_t, name: string) => entity(name, userId, false) }),
    asServiceRole: {
      entities: new Proxy({}, { get: (_t, name: string) => entity(name, userId, true) }),
    },
  });
  return { tables, state, client };
}

type Db = ReturnType<typeof database>;

async function call(db: Db, body: unknown, userId: string | null = null, slotIds = SLOTS) {
  const response = await handleSubmitOffline(
    new Request('https://example.test/f', { method: 'POST', body: JSON.stringify(body) }),
    {
      createClientFromRequest: () => db.client(userId),
      now: () => db.state.clock,
      sleep: tick,
      slotIds,
    },
  );
  return { status: response.status, body: await response.json() };
}

const OP = '3f0c9a1e-7a52-4a10-9a2b-6d9f1f7c2b41';
const payload = (extra: object = {}) => ({
  client_operation_id: OP,
  title: 'Synthetic capture',
  lat: 13.7563,
  lng: 100.5018,
  ...extra,
});
const submit = (db: Db, user: string | null = null, data = payload(), extra: object = {}) =>
  call(db, { entity_type: 'Location', payload: data, ...extra }, user);
const many = (n: number, f: () => Promise<any>) => Promise.all(Array.from({ length: n }, f));
const benign = (r: any) => r.status === 200 || (r.status === 202 && r.body.pending);

for (const staleness of [0, 0.5, 0.95])
  Deno.test(`one record from concurrent instances, ${staleness * 100}% stale reads`, async () => {
    for (let round = 0; round < 60; round++) {
      const db = database({ staleness });
      const results = await many(8, () => submit(db));
      assert(db.state.creates <= 1, `round ${round}: ${db.state.creates} creates`);
      assert(
        results.every((r) => benign(r) || r.status === 503),
        `round ${round}: replies`,
      );
      db.state.staleness = 0;
      const after = await submit(db);
      eq([db.state.creates, after.body.ok], [1, true], `round ${round}: converged`);
      eq(after.body.record.id, db.tables.Location[0].id, 'the one record');
      eq(db.state.slotCreates, 0, 'the function never creates a coordinator');
    }
  });

Deno.test('stale reads across crashes, lost replies and expiry never create twice', async () => {
  for (let round = 0; round < 600; round++) {
    const db = database({ staleness: Math.random() });
    const faults: Fault[] = ['none', 'lose-response', 'timeout-before', 429, 422];
    db.state.faults = Array.from({ length: 6 }, () => faults[Math.floor(Math.random() * 5)]);
    db.state.slotFaults = Array.from({ length: 10 }, () =>
      Math.random() < 0.15 ? 'lose-response' : 'none',
    );
    for (let wave = 0; wave < 4; wave++) {
      await many(3, () => submit(db));
      if (Math.random() < 0.5) db.state.clock += LEASE_MS + 1;
    }
    assert(db.tables.Location.length <= 1, `round ${round}: ${db.tables.Location.length} records`);
  }
});

Deno.test('every coordinator change is a single-id conditional update', async () => {
  const db = database();
  await submit(db);
  assert(db.state.writes.length >= 2, 'claim and completion');
  for (const query of db.state.writes) {
    eq(Object.keys(query).sort(), ['id', 'version'], 'plain id and version');
    assert(
      Object.values(query).every((v) => typeof v !== 'object'),
      'no operators',
    );
  }
});

Deno.test('without configured coordinator rows nothing is created', async () => {
  const db = database();
  const result = await call(db, { entity_type: 'Location', payload: payload() }, null, []);
  eq([result.status, result.body.code, db.state.creates], [503, 'NOT_CONFIGURED', 0], 'closed');
  const missing = await call(db, { entity_type: 'Location', payload: payload() }, null, ['gone']);
  eq([missing.status, db.state.creates], [503, 0], 'missing row fails closed');
});

Deno.test('a lost response is recovered and a replay echoes only what was sent', async () => {
  const db = database();
  db.state.faults = ['lose-response'];
  eq((await submit(db)).status, 503, 'unknown');
  const again = await submit(db);
  eq(again.body.record, { ...payload(), id: db.tables.Location[0].id }, 'own fields and id');
  eq(db.state.creates, 1, 'one create');
});

Deno.test('a claim with nothing written is never taken over', async () => {
  const db = database();
  db.state.faults = ['timeout-before'];
  await submit(db);
  eq((await submit(db)).body.pending, true, 'pending during the hold');
  db.state.clock += LEASE_MS + 1;
  const later = await many(5, () => submit(db));
  assert(
    later.every((r) => r.body.unconfirmed),
    'unconfirmed',
  );
  eq(db.state.creates, 0, 'nothing created');
});

for (const status of [400, 401, 403, 413, 422, 429])
  Deno.test(`a ${status} refusal frees the claim for a later attempt`, async () => {
    const db = database();
    db.state.faults = [status];
    eq((await submit(db)).status, status, 'reported');
    const next = await submit(db);
    eq([next.body.ok, db.state.creates], [true, 1], 'created once afterwards');
  });

Deno.test('a signed-in submission cannot change content under the same id', async () => {
  const db = database();
  await submit(db, 'user-a');
  const changed = await submit(db, 'user-a', payload({ title: 'Different' }));
  eq([changed.status, changed.body.code, db.state.creates], [409, 'PAYLOAD_MISMATCH', 1], 'no');
});

Deno.test('another account learns nothing and blocks nothing with a known id', async () => {
  const db = database();
  // The attacker goes first, with the victim's operation id.
  await submit(db, 'mallory', payload({ title: 'planted' }));
  const victim = await submit(db, 'victim');
  eq([victim.body.ok, victim.body.duplicate], [true, false], 'victim creates their own');
  const probe = await many(4, () => submit(db, 'mallory'));
  for (const r of probe) {
    assert(r.body.record?.id !== victim.body.record.id, 'victim id not disclosed');
    assert(!r.body.unconfirmed, 'no status of the victim');
  }
});

Deno.test('an anonymous caller who knows only the id learns and blocks nothing', async () => {
  const db = database();
  // Pre-emptive: different content under the same id, including a stuck claim.
  db.state.faults = ['timeout-before'];
  await submit(db, null, payload({ title: 'planted' }));
  const victim = await submit(db);
  eq([victim.body.ok, victim.body.duplicate], [true, false], 'victim not blocked');
  const probe = await submit(db, null, payload({ title: 'guess', lat: 0 }));
  eq(probe.body.duplicate, false, 'a probe only creates its own');
  assert(probe.body.record.id !== victim.body.record.id, 'id not disclosed');
});

Deno.test('concurrent sends never return a record of another owner', async () => {
  for (let round = 0; round < 40; round++) {
    const db = database({ staleness: 0.5 });
    db.tables.Location.push({ ...payload(), id: 'victim-record', created_by_id: 'victim' });
    for (const user of ['mallory', null]) {
      const results = await many(4, () => submit(db, user));
      assert(
        results.every((r) => r.body.record?.id !== 'victim-record'),
        `${user} sees it`,
      );
    }
  }
});

Deno.test('an uncoordinated record of the same owner and content is reused', async () => {
  const db = database();
  db.tables.Location.push({ ...payload(), id: 'old-record', created_by_id: 'anonymous' });
  const result = await submit(db);
  eq([result.body.duplicate, result.body.record.id, db.state.creates], [true, 'old-record', 0], '');
});

Deno.test('a draft saved under one account is refused under another', async () => {
  const db = database();
  for (const user of [null, 'user-b']) {
    const r = await submit(db, user, payload(), { expected_owner: 'user-a' });
    eq([r.status, r.body.code], [409, 'IDENTITY_MISMATCH'], 'refused');
  }
  eq(db.state.creates, 0, 'nothing filed');
  eq((await submit(db, 'user-a', payload(), { expected_owner: 'user-a' })).body.ok, true, 'owner');
});

Deno.test('requests shaped like the deployed client are coordinated too', async () => {
  const db = database({ staleness: 0.8 });
  await many(8, () => call(db, { entity_type: 'Location', payload: payload() }));
  eq(db.state.creates <= 1, true, 'at most one');
});

Deno.test('old completed entries are pruned and a late replay finds the record', async () => {
  const db = database();
  await submit(db);
  db.state.clock += RETENTION_MS + 1;
  // Any new claim in the same row prunes it.
  for (let i = 0; i < 24; i++) await submit(db, null, payload({ client_operation_id: `op-${i}` }));
  const replay = await submit(db);
  eq([replay.body.duplicate, db.tables.Location.length], [true, 25], 'found by lookup');
});

Deno.test('a full row evicts only older completed entries, never claims', async () => {
  const fill = (db: Db, state: 'done' | 'claimed', age: number) => {
    const entries = Object.fromEntries(
      Array.from({ length: MAX_ENTRIES }, (_, i) => [
        `k${i}`,
        { s: state, t: 't', at: db.state.clock - age, h: 'h', r: 'r' },
      ]),
    );
    db.tables.SubmissionSlot.forEach((row) => (row.entries = JSON.stringify(entries)));
  };
  for (const [state, age, ok] of [
    ['done', MIN_KEPT_MS + 1, true],
    ['done', 1000, false],
    ['claimed', RETENTION_MS * 2, false],
  ] as const) {
    const db = database();
    fill(db, state, age);
    const result = await submit(db);
    eq([result.status === 200, db.state.creates], [ok, ok ? 1 : 0], `${state} ${age}`);
    if (!ok) eq(result.body.code, 'COORDINATOR_FULL', 'says why');
  }
});

Deno.test('a request carrying only the id reaches no anonymous record', async () => {
  const db = database();
  db.tables.Location.push({ ...payload(), id: 'private', created_by_id: 'anonymous' });
  for (const guess of [{}, { lat: 13.7563 }, { lat: 13.7563, lng: 100.5018 }]) {
    const r = await call(db, {
      entity_type: 'Location',
      payload: { client_operation_id: OP, ...guess },
    });
    assert(r.body.record?.id !== 'private', JSON.stringify(guess));
  }
});

Deno.test('a changed, reordered or repeated coordinator list writes nothing', async () => {
  for (const list of [SLOTS.slice(0, 3), [...SLOTS].reverse(), [...SLOTS, SLOTS[0]]]) {
    const db = database();
    const r = await call(db, { entity_type: 'Location', payload: payload() }, null, list);
    eq([r.status, db.state.creates], [503, 0], list.join(','));
  }
});

Deno.test('a claim whose update reply is wrong is still recognised as ours', async () => {
  const db = database();
  const client = db.client;
  let lied = false;
  db.client = (user: string | null) => {
    const real = client(user);
    const slots = (real.asServiceRole.entities as any).SubmissionSlot;
    return {
      ...real,
      asServiceRole: {
        entities: new Proxy(
          {},
          {
            get: (_t, name: string) =>
              name !== 'SubmissionSlot'
                ? (real.asServiceRole.entities as any)[name]
                : {
                    ...slots,
                    updateMany: async (q: any, u: any) => {
                      const out = await slots.updateMany(q, u);
                      if (lied) return out;
                      lied = true;
                      return { updated: 0 };
                    },
                  },
          },
        ),
      },
    };
  };
  const r = await submit(db);
  eq([r.body.ok, db.state.creates], [true, 1], 'created once');
});
