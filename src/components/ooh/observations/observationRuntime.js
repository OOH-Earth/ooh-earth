import { createDraftStore } from '@/lib/observations/draftStore';
import { createMockBackend } from '@/lib/observations/mockBackend';

// One in-memory MOCK backend per page load. It resets on reload and is never persisted, so
// exact coordinates are not written anywhere by this mock (drafts store no coordinates either),
// and switchUser() drops a signed-out user's entries. No Base44 entity, function or upload is
// touched.
export const backend = createMockBackend();
export const drafts = createDraftStore();
export const SANDBOX_MODERATOR = { userId: 'sandbox-moderator', role: 'moderator' };

export const DOMAIN_COPY = {
  wildlife: {
    title: 'Wildlife',
    accent: '#7CFF6B',
    addLabel: 'Add observation',
    // [NEEDS CHECK against an official welfare source before any publication.]
    notice:
      'Observe from a distance. Do not disturb, feed, bait or approach animals, nests or dens.',
    cardNote: 'Group chosen by the contributor. Not verified.',
    locationStatement:
      'Public map position: hidden. Your exact location is kept private and is used only for review.',
  },
  pollution: {
    title: 'Pollution',
    accent: '#FF9F43',
    addLabel: 'Add observation',
    // Exact wording supplied by the owner.
    notice:
      'Do not approach or touch unknown liquids, chemicals, sharp waste or sewage. For immediate danger, contact local emergency services or the relevant authority. OOH Earth is not an official reporting channel.',
    cardNote: 'Visible observation, as reported. Not a measurement.',
    locationStatement: null,
  },
};

export const ERROR_COPY = {
  auth_required: 'Sign in to add an observation.',
  photo_required: 'Add at least one photo.',
  too_many_photos: 'You can add up to 9 photos.',
  invalid_photo: 'One of the photos cannot be used. Remove it and try again.',
  invalid_position: 'Enter a valid latitude and longitude.',
  invalid_category: 'Choose a category.',
  note_too_long: 'The note is too long.',
  review_required: 'Confirm that you reviewed your entry and the AI suggestion.',
  too_many_pending: 'You have too many entries waiting for review. Wait for some to be reviewed.',
  invalid_observed_at: 'Check the date and time. It cannot be more than a day ahead.',
  invalid_permission: 'Choose who may see this entry.',
  invalid_operation_id: 'Could not send this entry. Close the form and try again.',
  invalid_domain: 'This form is not available.',
  forbidden: 'You cannot change this entry.',
  not_found: 'That entry no longer exists.',
  server_error:
    'Could not save. Nothing was sent. If you try again, a second report might be created.',
  network: 'Could not reach the service. Nothing was sent.',
};
export const errorMessage = (code) =>
  ERROR_COPY[code] || 'Something went wrong. Nothing was sent. Try again.';
