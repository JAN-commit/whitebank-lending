/** Where the customer site's "Staff sign in" goes: the back office sign-in (set per environment). */
export const BACKOFFICE_URL = (process.env.NEXT_PUBLIC_BACKOFFICE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
export const SIGN_IN_HREF = `${BACKOFFICE_URL}/login`;
