import { isLoanOps, LOAN_OPS_ROLES } from './roles';

/** Spec loan-booking "Checker is another loan operations user": one loan ops role, as in PRD 4.1. */
describe('loan ops roles', () => {
  it('only LOAN_OPS counts as loan ops; the old supervisor value and other roles do not', () => {
    expect([...LOAN_OPS_ROLES]).toEqual(['LOAN_OPS']);
    expect(isLoanOps('LOAN_OPS')).toBe(true);
    for (const r of ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS_SUPERVISOR']) expect(isLoanOps(r)).toBe(false);
  });
});
