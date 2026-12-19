import { MAX_PHOTOS, MAX_PHOTO_BYTES } from './limits.js';

// Multi-photo state for the capture flow, as a pure reducer so it can be tested without a DOM.
// Photo status: queued -> processing -> ready | failed. Nothing is uploaded: "ready" means the
// file passed validation and was re-encoded locally (which strips EXIF for JPEG/PNG/WebP).
export const initialPhotos = { items: [], aiPhotoId: null, notice: null };

const sig = (f) => `${f.name}|${f.size}|${f.lastModified ?? 0}`;

export function photosReducer(state, action) {
  switch (action.type) {
    case 'add': {
      // action.files: [{ id, name, size, lastModified }]
      const items = [...state.items];
      let notice = null;
      for (const f of action.files) {
        if (items.length >= MAX_PHOTOS) {
          notice = `You can add up to ${MAX_PHOTOS} photos.`;
          break;
        }
        if (f.size > MAX_PHOTO_BYTES) {
          items.push({ ...f, status: 'failed', error: 'Image is too large.' });
          continue;
        }
        if (items.some((p) => sig(p) === sig(f))) {
          notice = 'That photo is already added.';
          continue;
        }
        items.push({
          id: f.id,
          name: f.name,
          size: f.size,
          lastModified: f.lastModified ?? 0,
          status: 'queued',
          error: null,
        });
      }
      return { ...state, items, notice };
    }
    case 'processing':
      return setStatus(state, action.id, { status: 'processing', error: null });
    case 'ready':
      return setStatus(state, action.id, {
        status: 'ready',
        error: null,
        previewUrl: action.previewUrl ?? null,
      });
    case 'failed':
      return {
        ...setStatus(state, action.id, {
          status: 'failed',
          error: action.error || 'That photo could not be used.',
        }),
        aiPhotoId: state.aiPhotoId === action.id ? null : state.aiPhotoId,
      };
    case 'retry':
      return setStatus(state, action.id, { status: 'queued', error: null });
    case 'remove': {
      const items = state.items.filter((p) => p.id !== action.id);
      return {
        ...state,
        items,
        aiPhotoId: state.aiPhotoId === action.id ? null : state.aiPhotoId,
        notice: null,
      };
    }
    case 'chooseAiPhoto': {
      const p = state.items.find((x) => x.id === action.id);
      // only a ready photo can be sent to a (mock) model, and only one at a time
      return p && p.status === 'ready' ? { ...state, aiPhotoId: action.id } : state;
    }
    case 'reset':
      return initialPhotos;
    default:
      return state;
  }
}

function setStatus(state, id, patch) {
  return { ...state, items: state.items.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
}

export function photoSummary(state) {
  const c = { queued: 0, processing: 0, ready: 0, failed: 0 };
  for (const p of state.items) c[p.status] += 1;
  return { ...c, total: state.items.length };
}

/** Submittable: at least one ready photo, nothing still working, nothing failed left unresolved. */
export function photosSubmittable(state) {
  const s = photoSummary(state);
  return s.ready >= 1 && s.queued === 0 && s.processing === 0 && s.failed === 0;
}
