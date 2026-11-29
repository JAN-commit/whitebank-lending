import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { applyServerErrors } from './form-errors';

function fakeForm(values: object) {
  const set: Record<string, string> = {};
  return { set, form: { getValues: () => values, setError: (name: never, e: { message: string }) => { set[name as string] = e.message; } } };
}

describe('applyServerErrors (spec staff-form-validation: Server field errors land on the same field)', () => {
  it('Scenario "Server field error mapped": purpose gets the server message and no other field gets an error', () => {
    const { set, form } = fakeForm({ amount: '150000', tenor: '24', purpose: 'x'.repeat(250) });
    const banner = applyServerErrors(form, new ApiError(400, 'VALIDATION_FAILED', 'The request has invalid or missing fields', {
      code: 'VALIDATION_FAILED', errors: [{ field: 'purpose', message: 'purpose must be shorter than or equal to 200 characters' }],
    }));
    expect(set).toEqual({ purpose: 'purpose must be shorter than or equal to 200 characters' });
    expect(banner).toBeNull();
  });

  it('renames API fields with fieldMap (requestedAmountCentavos lands on amount)', () => {
    const { set, form } = fakeForm({ amount: '', tenor: '' });
    applyServerErrors(form, new ApiError(400, 'VALIDATION_FAILED', 'x', { errors: [{ field: 'requestedAmountCentavos', message: 'Amount is above the product maximum' }] }), { requestedAmountCentavos: 'amount' });
    expect(set).toEqual({ amount: 'Amount is above the product maximum' });
  });

  it('a field the form does not show goes to the banner', () => {
    const { set, form } = fakeForm({ amount: '' });
    const banner = applyServerErrors(form, new ApiError(400, 'VALIDATION_FAILED', 'x', { errors: [{ field: 'channel', message: 'channel must be one of BRANCH, EMAIL' }] }));
    expect(set).toEqual({});
    expect(banner).toEqual({ title: 'Please check the highlighted fields', message: null, fieldErrors: ['channel must be one of BRANCH, EMAIL'] });
  });

  it('Scenario "Business rule error goes to the banner" (revamp-ui): a second approver gets "Action not available right now", not INVALID_STATE', () => {
    const { set, form } = fakeForm({ decision: 'APPROVE', note: '' });
    const banner = applyServerErrors(form, new ApiError(409, 'INVALID_STATE', 'You cannot approve or decline while the application is approved.', { code: 'INVALID_STATE' }));
    expect(set).toEqual({});
    expect(banner?.title).toBe('Action not available right now');
    expect(JSON.stringify(banner)).not.toContain('INVALID_STATE');
  });

  it('an authority-limit refusal (reached only by a direct API call now) still shows plain words', () => {
    const { form } = fakeForm({ decision: 'APPROVE' });
    const banner = applyServerErrors(form, new ApiError(403, 'AUTHORITY_LIMIT_EXCEEDED', 'PHP 300,000 is above your PHP 150,000 limit', { code: 'AUTHORITY_LIMIT_EXCEEDED' }));
    expect(banner?.title).toBe('Above your approval authority');
    expect(JSON.stringify(banner)).not.toContain('AUTHORITY_LIMIT_EXCEEDED');
  });

  it('Scenario "Wrong role still blocked by the API" (title part): FORBIDDEN_ROLE reads "Not allowed for your role"', () => {
    const { form } = fakeForm({ action: 'APPROVE' });
    const banner = applyServerErrors(form, new ApiError(403, 'FORBIDDEN_ROLE', 'Only a loan officer can recommend', { code: 'FORBIDDEN_ROLE' }));
    expect(banner?.title).toBe('Not allowed for your role');
    expect(JSON.stringify(banner)).not.toContain('FORBIDDEN_ROLE');
  });
});
