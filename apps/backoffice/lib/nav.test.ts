import { describe, expect, it } from 'vitest';
import type { Role } from '@whitebank/ui/types';
import { navFor } from './nav';
import { LANDING } from './queues';

/** What each role is shown. The API enforces access; this checks the sidebar and landing page only. */
const hrefs = (role: Role) => navFor(role).flatMap((g) => g.items.map((i) => i.href));
const local = (role: Role) => hrefs(role).filter((h) => h.startsWith('/'));

describe('back office navigation', () => {
  it('only branch and loan officers get the new application link', () => {
    for (const role of ['BRANCH_OFFICER', 'LOAN_OFFICER'] as const) expect(local(role)).toContain('/applications/new');
    for (const role of ['APPROVER', 'LOAN_OPS'] as const) expect(local(role)).not.toContain('/applications/new');
  });

  it('loan operations gets the booking screens and lands on Home (one loan ops role, PRD 4.1)', () => {
    expect(local('LOAN_OPS')).toEqual(expect.arrayContaining(['/booking', '/disbursements', '/exceptions']));
    expect(LANDING.LOAN_OPS).toBe('/home');
  });

  it('Scenario "Navigation for an approver": no new application, booking or disbursement link', () => {
    for (const h of ['/applications/new', '/booking', '/disbursements']) expect(local('APPROVER')).not.toContain(h);
  });

  it('Scenario "Simulated services link for every role": the sidebar ends with the back office simulators screen', () => {
    for (const role of ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS'] as const) {
      const groups = navFor(role);
      const last = groups[groups.length - 1];
      expect(last.group).toBe('Integrations');
      expect(last.items.map((i) => i.href)).toEqual(['/simulators']);
    }
  });
});

describe('spec permission-aware-actions', () => {
  it('Scenario "Navigation for an approver": no new application, booking or disbursement link', () => {
    const h = local('APPROVER');
    expect(h).toContain('/approvals');
    for (const x of ['/applications/new', '/booking', '/disbursements']) expect(h).not.toContain(x);
  });
});

describe('spec home-loan-committee "Committee screen" (F5)', () => {
  it('approvers get the Committee link', () => {
    expect(local('APPROVER')).toContain('/committee');
  });
  it('Scenario "Loan officer has no Committee link": no Committee link for a loan officer (or any role but the approver)', () => {
    for (const role of ['BRANCH_OFFICER', 'LOAN_OFFICER', 'LOAN_OPS', 'LOAN_OPS_SUPERVISOR'] as const) expect(local(role)).not.toContain('/committee');
  });
});
