// Wording for the map capture dialogs. It describes what the client already does (see
// offlineQueue.js and useOfflineSync.js) and changes none of it.
export const QUEUED_HEADING = 'Saved on this device';

export function queuedMessage(offline) {
  return offline
    ? 'You are offline. It is saved on this device and has not been sent. Check Saved drafts for its status.'
    : 'We could not confirm this was received. It is saved on this device; check Saved drafts for its status. It is not sent again unless you choose to.';
}
