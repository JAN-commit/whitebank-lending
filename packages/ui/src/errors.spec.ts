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

describe('restored-flow codes have plain titles (found in the 1 Dec manual walk: "Ltv above limit")', () => {
  const codes = ['ALREADY_VOTED', 'APPRAISAL_UNAVAILABLE', 'BOOKING_ALREADY_SENT', 'COLLATERAL_EXISTS', 'COLLATERAL_REQUIRED', 'COMMITTEE_REQUIRED',
    'DEMO_CONTROL_DISABLED', 'LTV_ABOVE_LIMIT', 'NOT_SECURED', 'OCR_UNREADABLE', 'PRICING_MISMATCH', 'STALE_RULE_SET_BASE'];
  it.each(codes)('%s has an explicit title, not the code turned into words', (code) => {
    const fallback = code.toLowerCase().replace(/_/g, ' ');
    expect(errorTitle(code).toLowerCase()).not.toBe(fallback);
  });
  it('LTV_ABOVE_LIMIT reads "Loan-to-value above the limit"', () => {
    expect(errorTitle('LTV_ABOVE_LIMIT')).toBe('Loan-to-value above the limit');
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
