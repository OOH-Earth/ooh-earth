import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uploadErrorMessage, UPLOADS_UNAVAILABLE } from './validateUpload.js';

test('a refused allowance says uploads are unavailable, not to retry', () => {
  assert.equal(uploadErrorMessage({ status: 402 }, 'x'), UPLOADS_UNAVAILABLE);
  assert.equal(uploadErrorMessage({ response: { status: 402 } }, 'x'), UPLOADS_UNAVAILABLE);
});

test('other failures keep the existing message', () => {
  assert.equal(uploadErrorMessage({ status: 500 }, 'Photo upload failed.'), 'Photo upload failed.');
  assert.equal(uploadErrorMessage(undefined, 'Photo upload failed.'), 'Photo upload failed.');
});
