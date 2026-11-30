import { describe, expect, it } from 'vitest';
import { ApiError, parseStoredUser } from './api';
import { signInSchema } from './schemas/sign-in';
import { BAD_CREDENTIALS, reasonMessage, signInMessage, signInRedirect } from './sign-in';

/** Spec staff-sign-in (revamp-ui). The API checks credentials and the rate limit; this tests what the screen says. */
const issues = (v: unknown) => {
  const r = signInSchema.safeParse(v);
  // The form shows the first message per field, as the zod resolver does.
  return r.success ? {} : Object.fromEntries([...r.error.issues].reverse().map((i) => [String(i.path[0]), i.message]));
};
const noCode = (s: string) => expect(s).not.toMatch(/[A-Z]{2,}_[A-Z]/);

describe('sign-in form validation', () => {
  it('Scenario "Empty fields": each field gets its own message, so nothing is sent', () => {
    expect(issues({ email: '', password: '' })).toEqual({ email: 'Enter your email', password: 'Enter your password' });
  });

  it('Scenario "Email not in email format": rina.aquino is refused on the email field only', () => {
    expect(issues({ email: 'rina.aquino', password: 'anything' })).toEqual({ email: 'Enter a valid email address' });
  });

  it('a well-formed email and any password pass (the API decides if they are right)', () => {
    expect(issues({ email: ' rina.aquino@whitebank.test ', password: 'x' })).toEqual({});
  });
});

describe('sign-in messages', () => {
  const invalid = new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect', {});

  it('Scenario "Wrong password": one generic message, no code', () => {
    expect(signInMessage(invalid)).toBe('Email or password is incorrect');
    noCode(signInMessage(invalid));
  });

  it('Scenario "Unknown email": the same message, whatever the server text says', () => {
    expect(signInMessage(new ApiError(401, 'INVALID_CREDENTIALS', 'No such user', {}))).toBe(BAD_CREDENTIALS);
  });

  it('Scenario "Too many attempts": the real wait from the API, no RATE_LIMITED', () => {
    const e = new ApiError(429, 'RATE_LIMITED', 'Too many requests. Try again in 42 seconds.', { retryAfterSeconds: 42 });
    expect(signInMessage(e)).toBe('Too many attempts. Try again in 42 seconds.');
    noCode(signInMessage(e));
  });

  it('a 429 with no wait time falls back to "in a minute"', () => {
    expect(signInMessage(new ApiError(429, 'RATE_LIMITED', '', {}))).toBe('Too many attempts. Try again in a minute.');
  });

  it('Scenario "Session expired": ?reason=expired gives the session-ended note', () => {
    expect(reasonMessage('expired')).toBe('Your session has ended. Please sign in again.');
    expect(reasonMessage(null)).toBeNull();
    expect(reasonMessage('anything-else')).toBeNull();
  });

  it('the API being down is said plainly', () => {
    expect(signInMessage(new ApiError(0, 'NETWORK', 'Cannot reach the server. Check that the API is running.', {}))).toBe('Cannot reach the server. Check that the API is running.');
  });
});

/** Spec staff-sign-in (polish-ui-production) "Session note only when a session really ended". */
describe('where a refused call sends the user', () => {
  it('Scenario "Back after sign-out": no stored session, so sign-in opens with no note', () => {
    expect(signInRedirect(false)).toBe('/login');
    expect(reasonMessage(new URLSearchParams(signInRedirect(false).split('?')[1] ?? '').get('reason'))).toBeNull();
  });
  it('Scenario "Expired session still explained": a stored session the API refused gets the note', () => {
    expect(signInRedirect(true)).toBe('/login?reason=expired');
    expect(reasonMessage('expired')).toBe('Your session has ended. Please sign in again.');
  });
});

describe('parseStoredUser (code review on PR #18): a stored session with a removed role goes back to sign-in', () => {
  const u = (role: string) => JSON.stringify({ id: 'u', email: 'ella.reyes@whitebank.test', name: 'Ella Reyes', role, authorityLimitCentavos: null });
  it('keeps a stored user whose role the back office knows, including the restored roles (restore-full-scope)', () => {
    for (const role of ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'COMPLIANCE', 'CREDIT_RISK', 'TENANT_ADMIN', 'COLLECTIONS']) {
      expect(parseStoredUser(u(role))?.role).toBe(role);
    }
  });
  it('drops a user saved under the removed loan operations supervisor role, an unknown role, or unreadable data', () => {
    expect(parseStoredUser(u('LOAN_OPS_SUPERVISOR'))).toBeNull();
    expect(parseStoredUser(u('SOMETHING'))).toBeNull();
    expect(parseStoredUser('{not json')).toBeNull();
    expect(parseStoredUser(null)).toBeNull();
  });
});
