import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { describeError, errorTitle } from './errors';

/** The 429 body the API sends (spec api-rate-limiting: 429 response contract). */
const rateLimited = (seconds: number) =>
  new ApiError(429, 'RATE_LIMITED', `Too many requests. Try again in ${seconds} seconds.`, {
    type: 'https://whitebank.example/problems/rate_limited', title: 'RATE_LIMITED', status: 429, code: 'RATE_LIMITED',
    detail: `Too many requests. Try again in ${seconds} seconds.`, retryAfterSeconds: seconds,
  });

describe('Scenario "Sign-in screen after too many attempts" (errors.ts level; the screen itself is walked by hand)', () => {
  it('titles RATE_LIMITED as "Too many attempts"', () => {
    expect(errorTitle('RATE_LIMITED')).toBe('Too many attempts');
  });

  it('shows the wait time from retryAfterSeconds and no raw code or status', () => {
    const d = describeError(rateLimited(37));
    expect(d.title).toBe('Too many attempts');
    expect(d.message).toContain('37 seconds');
    const shown = `${d.title} ${d.message}`;
    expect(shown).not.toMatch(/RATE_LIMITED|429/);
  });
});

describe('describeError (no raw codes in user-facing text)', () => {
  it('uses the plain title, never the server title, which carries the code', () => {
    const d = describeError(new ApiError(403, 'FORBIDDEN_ROLE', 'Your role cannot do this', { title: 'FORBIDDEN_ROLE', code: 'FORBIDDEN_ROLE' }));
    expect(d.title).toBe('Not allowed for your role');
    expect(`${d.title} ${d.message}`).not.toContain('FORBIDDEN_ROLE');
  });

  it('lists field messages and hides the generic detail for validation errors', () => {
    const d = describeError(new ApiError(400, 'VALIDATION_FAILED', 'The request has invalid or missing fields', {
      code: 'VALIDATION_FAILED', errors: [{ field: 'purpose', message: 'purpose must be shorter than or equal to 200 characters' }],
    }));
    expect(d).toEqual({ title: 'Please check the highlighted fields', message: null, fieldErrors: ['purpose must be shorter than or equal to 200 characters'] });
  });

  it('handles a non-API error', () => {
    expect(describeError(new Error('Failed to fetch'))).toEqual({ title: 'Something went wrong', message: 'Failed to fetch', fieldErrors: [] });
  });
});

describe('spec loan-booking "Only a loan operations supervisor confirms": banner for CHECKER_NOT_SUPERVISOR', () => {
  it('plain title and the server sentence, never the code', () => {
    const e = new ApiError(403, 'CHECKER_NOT_SUPERVISOR', 'Only a loan operations supervisor can confirm a booking.', {
      type: 'https://whitebank.example/problems/checker_not_supervisor', title: 'CHECKER_NOT_SUPERVISOR', status: 403, code: 'CHECKER_NOT_SUPERVISOR',
      detail: 'Only a loan operations supervisor can confirm a booking.',
    });
    const d = describeError(e);
    expect(d.title).toBe('Needs a loan operations supervisor');
    expect(d.message).toBe('Only a loan operations supervisor can confirm a booking.');
    expect(JSON.stringify(d)).not.toContain('CHECKER_NOT_SUPERVISOR');
  });
});
