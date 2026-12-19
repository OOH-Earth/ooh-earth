// Input limits shared by the UI and the mock service. The service re-checks every one of them:
// a limit that only the form enforces is not a limit.
export const MAX_PHOTOS = 9; // per observation
export const MAX_AI_PHOTOS = 1; // one explicitly chosen photo; no bounded multi-file contract exists yet
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024; // same ceiling as validateUpload.js
export const MAX_NOTE_CHARS = 1000;
export const MAX_NAME_CHARS = 80; // possible_names entries
export const MAX_POSSIBLE_NAMES = 3;
export const MAX_DRAFTS_PER_OWNER = 20;
export const MAX_DRAFT_BYTES = 20_000; // serialised size of one draft (metadata only, no photo bytes)
export const MAX_OBSERVATIONS_PER_USER_PENDING = 50; // mock stand-in for a server-side submission cap
