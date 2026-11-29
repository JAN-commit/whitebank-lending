/**
 * Sign-in screen messages (spec staff-sign-in). Pure, so every message is unit tested in sign-in.spec.ts. The API
 * stays the authority for credentials and the rate limit; nothing here changes auth.
 */
import { ApiError } from './api';
import { describeError } from './errors';

export const BAD_CREDENTIALS = 'Email or password is incorrect';
export const SESSION_ENDED = 'Your session has ended. Please sign in again.';

/**
 * What the sign-in screen says after a failed attempt. A 401 is always the one generic message, so it never tells which
 * field was wrong. A 429 keeps the real wait from the API (spec api-rate-limiting "Staff see a plain message when
 * limited"), with "in a minute" only when the API gave none (revamp-ui D5). Other errors use their plain title.
 */
export function signInMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) return BAD_CREDENTIALS;
  if (error instanceof ApiError && error.status === 429) {
    const s = Number(error.body.retryAfterSeconds);
    if (Number.isFinite(s) && s > 0) return `Too many attempts. Try again in ${Math.ceil(s)} second${Math.ceil(s) === 1 ? '' : 's'}.`;
    return 'Too many attempts. Try again in a minute.';
  }
  const d = describeError(error);
  if (!d.message) return d.title;
  return d.message.startsWith(d.title) ? d.message : `${d.title}. ${d.message}`;
}

/** The note shown above the form when the user was sent back to sign in (`?reason=expired`). */
export function reasonMessage(reason: string | null | undefined): string | null {
  return reason === 'expired' ? SESSION_ENDED : null;
}

/**
 * Where a refused call sends the user (spec staff-sign-in "Session note only when a session really ended"): with the
 * "session ended" note only when a stored session was refused. With no stored session (for example Back after signing
 * out) the sign-in screen opens with no note.
 */
export function signInRedirect(hadSession: boolean): string {
  return hadSession ? '/login?reason=expired' : '/login';
}
