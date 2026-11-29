import { describe, expect, it } from 'vitest';
import { confirmBlock, NOT_SUPERVISOR_MESSAGE } from './booking';

/** Spec loan-booking "Back office disables the action for loan ops". The API is the real check (booking.e2e-spec.ts). */
const marco = { id: 'u-marco', role: 'LOAN_OPS' as const };
const ella = { id: 'u-ella', role: 'LOAN_OPS_SUPERVISOR' as const };

describe('confirmBlock', () => {
  it('the preparer is blocked by maker-checker first, even when not a supervisor', () => {
    expect(confirmBlock(marco, { preparedById: marco.id })?.kind).toBe('maker');
    expect(confirmBlock(ella, { preparedById: ella.id })?.kind).toBe('maker');
  });

  it('loan ops on a booking someone else prepared sees the plain supervisor reason, no raw code', () => {
    const block = confirmBlock(marco, { preparedById: ella.id });
    expect(block).toEqual({ kind: 'not-supervisor', message: NOT_SUPERVISOR_MESSAGE });
    expect(block?.message).toBe('Only a loan operations supervisor can confirm a booking');
    expect(block?.message).not.toMatch(/[A-Z]{2,}_[A-Z]/);
  });

  it('the supervisor on a booking someone else prepared can confirm', () => {
    expect(confirmBlock(ella, { preparedById: marco.id })).toBeNull();
  });
});
