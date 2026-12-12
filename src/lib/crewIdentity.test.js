import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  awardFirstPerspective,
  emptyState,
  isPatternUnlocked,
  resetEmblem,
  sanitizeState,
  MEDAL_ID,
  NAME_MAX,
} from './crewIdentity.js';

test('locked pattern is unavailable without the medal and available with it', () => {
  assert.equal(isPatternUnlocked('meridian', {}), false);
  assert.equal(isPatternUnlocked('grid', {}), true);
  assert.equal(isPatternUnlocked('meridian', { [MEDAL_ID]: '2026-12-12T00:00:00.000Z' }), true);
  assert.equal(isPatternUnlocked('nope', {}), false);
});

test('tampered storage cannot select a locked pattern or inject markup', () => {
  const s = sanitizeState({
    emblem: {
      shape: 'x',
      pattern: 'meridian',
      color: 'url(javascript:1)',
      name: '<img onerror=1>',
    },
    medals: {},
  });
  assert.equal(s.emblem.pattern, 'grid');
  assert.equal(s.emblem.shape, 'hex');
  assert.equal(s.emblem.color, 'green');
  assert.ok(!s.emblem.name.includes('<'));
});

test('name is capped by code point and stripped of control characters', () => {
  const s = sanitizeState({ emblem: { name: `a\u0000${'😀'.repeat(60)}` }, medals: {} });
  assert.equal(Array.from(s.emblem.name).length, NAME_MAX);
  assert.ok(!s.emblem.name.includes('\u0000'));
});

test('medal needs all three steps, is granted once, and keeps its first date', () => {
  const base = emptyState();
  assert.deepEqual(awardFirstPerspective(base, { select: true, filter: true }).medals, {});
  assert.deepEqual(awardFirstPerspective(base, null).medals, {});
  const first = awardFirstPerspective(
    base,
    { select: true, filter: true, view: true },
    new Date('2026-12-12T01:00:00Z'),
  );
  assert.equal(first.medals[MEDAL_ID], '2026-12-12T01:00:00.000Z');
  const again = awardFirstPerspective(
    first,
    { select: true, filter: true, view: true },
    new Date('2027-01-01T00:00:00Z'),
  );
  assert.equal(again.medals[MEDAL_ID], '2026-12-12T01:00:00.000Z');
});

test('a bogus medal value is dropped', () => {
  assert.deepEqual(sanitizeState({ medals: { [MEDAL_ID]: 'not a date' } }).medals, {});
  assert.deepEqual(sanitizeState({ medals: { [MEDAL_ID]: true } }).medals, {});
});

test('reset restores defaults but keeps the earned medal', () => {
  const earned = awardFirstPerspective(emptyState(), { select: true, filter: true, view: true });
  const changed = { ...earned, emblem: { ...earned.emblem, pattern: 'meridian', shape: 'circle' } };
  const r = resetEmblem(changed);
  assert.equal(r.emblem.pattern, 'grid');
  assert.equal(r.emblem.shape, 'hex');
  assert.ok(r.medals[MEDAL_ID]);
});
