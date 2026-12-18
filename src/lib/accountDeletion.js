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
    return {
      status,
      signOut: true,
      message: `Your account was removed, but some linked records could not be deleted. Email ${DELETION_CONTACT} to finish the removal. Some records (payments, on-chain history) are retained.`,
    };
  }
  return {
    status: 'blocked',
    signOut: false,
    message: `We could not delete your account, so nothing was changed. Try again later or email ${DELETION_CONTACT}.`,
  };
}
