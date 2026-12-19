// Interprets the result of the deleteMyAccount function honestly.
// The function reports status 'completed' | 'partial' | 'blocked'; the UI used
// to ignore it and sign the person out as if deletion had succeeded.
export const DELETION_CONTACT = 'hello@ooh.earth'; // [OWNER TO CONFIRM]

export function interpretDeletion(response) {
  const body =
    response && typeof response === 'object' && 'data' in response ? response.data : response;
  const status = body?.status;
  if (status === 'completed') {
    return {
      status,
      signOut: true,
      message: 'Your account and the contributions linked to it were deleted.',
    };
  }
  if (status === 'partial') {
    // Stay signed in so the person actually reads this; a redirect would discard it.
    return {
      status,
      signOut: false,
      message: `Deletion was only partly completed: some linked records could not be removed. Email ${DELETION_CONTACT} to finish the request. Payment and on-chain records are retained. You are still signed in; sign out when you are ready.`,
    };
  }
  return {
    status: 'blocked',
    signOut: false,
    message: `We could not delete your account, so nothing was changed. Try again later or email ${DELETION_CONTACT}.`,
  };
}
