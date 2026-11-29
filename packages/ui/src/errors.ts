import { ApiError } from './api';

/** Plain-language titles for API error codes. The code itself is never shown to users. */
const TITLES: Record<string, string> = {
  EXTERNAL_SERVICE_UNAVAILABLE: 'External service unavailable',
  BOOKING_FAILED: 'Booking failed',
  ALREADY_BOOKED: 'Already booked',
  AUTHORITY_LIMIT_EXCEEDED: 'Above your approval authority',
  MAKER_CHECKER: 'Needs a second person',
  CHECKER_NOT_SUPERVISOR: 'Needs a loan operations supervisor',
  OVERRIDE_REASON_REQUIRED: 'Override reason required',
  RECOMMENDATION_IS_DECLINE: 'Recommendation is to decline',
  DUPLICATE_APPLICATION: 'Application already open',
  PRE_BOOKING_CHECK_FAILED: 'Pre-booking checklist not met',
  IDEMPOTENCY_KEY_REUSED: 'Request already used',
  SCHEDULE_MISMATCH: 'Schedule does not match',
  INVALID_STATE: 'Action not available right now',
  VALIDATION_FAILED: 'Please check the highlighted fields',
  FORBIDDEN_ROLE: 'Not allowed for your role',
  UNAUTHENTICATED: 'Please sign in again',
  INVALID_CREDENTIALS: 'Sign-in failed',
  NOT_FOUND: 'Not found',
  NETWORK: 'Cannot reach the server',
  INTERNAL_ERROR: 'Something went wrong',
  CONTACT_RULE_BLOCKED: 'Call blocked by contact rules',
  RESTRUCTURE_IN_PROGRESS: 'Restructuring already in progress',
  WRITE_OFF_NOT_ELIGIBLE: 'Not eligible for write-off yet',
  WRITE_OFF_IN_PROGRESS: 'Write-off already recommended',
  RATE_LIMITED: 'Too many attempts',
};

/** "SOME_CODE" -> "Some code", for codes without an explicit title. */
export function errorTitle(code: string): string {
  if (TITLES[code]) return TITLES[code];
  const s = code.replace(/^HTTP_\d+$/, 'Request failed').toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * What an error banner shows: a plain title, the server's explanation (for a 429 it carries the wait time), and field
 * messages. Never the code or the HTTP status. The server `title` is ignored because the filter sends the code there.
 */
export function describeError(error: unknown): { title: string; message: string | null; fieldErrors: string[] } {
  const e = error instanceof ApiError ? error : null;
  const title = e ? errorTitle(e.code) : 'Something went wrong';
  const fieldErrors = (e?.body.errors ?? []).map((x) => x.message);
  // For validation errors the field list says it all; otherwise show the server's explanation.
  const raw = e ? (fieldErrors.length ? null : e.message) : String((error as Error)?.message ?? error);
  return { title, message: raw && raw !== title ? raw : null, fieldErrors };
}
