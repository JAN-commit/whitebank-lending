import { isLoanOps, LOAN_OPS_ROLES, REPORT_ROLES, SIMULATOR_CONTROL_ROLES } from './roles';

/** Spec loan-booking "Checker is another loan operations user": one loan ops role, as in PRD 4.1. */
describe('loan ops roles', () => {
  it('only LOAN_OPS counts as loan ops; the old supervisor value and other roles do not', () => {
    expect([...LOAN_OPS_ROLES]).toEqual(['LOAN_OPS']);
    expect(isLoanOps('LOAN_OPS')).toBe(true);
    for (const r of ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS_SUPERVISOR']) expect(isLoanOps(r)).toBe(false);
  });
});

/** Spec reporting "Report access by role" and simulator-control: one list each for the API and the back office. */
describe('restored role lists', () => {
  it('the six PRD 4.1 report roles, no branch officer or loan operations', () => {
    expect([...REPORT_ROLES]).toEqual(['LOAN_OFFICER', 'APPROVER', 'COLLECTIONS', 'CREDIT_RISK', 'COMPLIANCE', 'TENANT_ADMIN']);
    for (const r of ['BRANCH_OFFICER', 'LOAN_OPS']) expect(REPORT_ROLES).not.toContain(r);
  });

  it('only the tenant admin changes simulators', () => {
    expect([...SIMULATOR_CONTROL_ROLES]).toEqual(['TENANT_ADMIN']);
  });
});
