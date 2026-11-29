import { BOOKING_CHECKER_ROLE, isLoanOps, LOAN_OPS_ROLES } from './roles';

/** Spec loan-booking "Only a loan operations supervisor confirms": one list for both loan ops roles. */
describe('loan ops roles', () => {
  it('both loan ops roles count as loan ops, nobody else does', () => {
    expect([...LOAN_OPS_ROLES]).toEqual(['LOAN_OPS', 'LOAN_OPS_SUPERVISOR']);
    expect(isLoanOps('LOAN_OPS')).toBe(true);
    expect(isLoanOps('LOAN_OPS_SUPERVISOR')).toBe(true);
    for (const r of ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER']) expect(isLoanOps(r)).toBe(false);
  });

  it('only the supervisor is the booking checker', () => {
    expect(BOOKING_CHECKER_ROLE).toBe('LOAN_OPS_SUPERVISOR');
  });
});
