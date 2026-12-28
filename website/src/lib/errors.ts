/** A message that is safe to show to the person making the request. */
export class UserError extends Error {}
export const forbidden = () => new UserError("You do not have permission to do that.");
