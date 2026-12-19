import test from 'node:test';
import assert from 'node:assert/strict';
import { interpretDeletion } from './accountDeletion.js';

test('completed signs out and says deleted', () => {
  const r = interpretDeletion({ data: { status: 'completed' } });
  assert.equal(r.signOut, true);
  assert.match(r.message, /deleted/);
});
test('partial stays signed in and tells the person the removal is unfinished', () => {
  const r = interpretDeletion({ status: 'partial' });
  assert.equal(r.signOut, false, 'must stay on the page so the message is read');
  assert.match(r.message, /only partly completed/);
  assert.match(r.message, /still signed in/);
});
test('blocked, errors and unknown shapes never claim success or sign out', () => {
  for (const input of [{ data: { status: 'blocked' } }, undefined, null, {}, { data: {} }, 'x']) {
    const r = interpretDeletion(input);
    assert.equal(r.status, 'blocked');
    assert.equal(r.signOut, false);
  }
});
