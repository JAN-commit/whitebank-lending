import { describe, expect, it } from 'vitest';
import type { Role } from '@whitebank/ui/types';
import { canOpen, type ScreenKey } from '@whitebank/ui/can';
import { navFor } from './nav';
import { LANDING } from './queues';

/** What each role is shown. The API enforces access; this checks the sidebar and landing page only. */
const hrefs = (role: Role) => navFor(role).flatMap((g) => g.items.map((i) => i.href));
const local = (role: Role) => hrefs(role).filter((h) => h.startsWith('/'));
const REPORT_HREFS = ['/reports/funnel', '/reports/turnaround', '/reports/decisions', '/reports/portfolio', '/reports/collections'];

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
    for (const role of ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'COMPLIANCE', 'CREDIT_RISK', 'TENANT_ADMIN', 'COLLECTIONS'] as const) {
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

  it('Scenario "Navigation for the restored roles": Diane, Celia and Jun see only their screens, no new application, approval or booking link', () => {
    for (const role of ['COMPLIANCE', 'CREDIT_RISK', 'COLLECTIONS'] as const) {
      const h = local(role);
      for (const x of ['/applications/new', '/approvals', '/booking', '/disbursements', '/exceptions', '/queues']) expect(h).not.toContain(x);
      for (const x of h) expect(canOpen(role, x as ScreenKey)).toBe(true);
    }
    expect(local('COMPLIANCE')).toEqual(['/home', '/applications', '/aml', '/audit', ...REPORT_HREFS, '/decisioning', '/simulators']);
    expect(local('CREDIT_RISK')).toEqual(['/home', ...REPORT_HREFS, '/decisioning', '/simulators']);
    expect(local('COLLECTIONS')).toEqual(['/home', '/collections', '/collections/queue', '/collections/restructuring', '/collections/write-off', ...REPORT_HREFS, '/simulators']);
  });

  it('spec compliance-escalation "Compliance sidebar": AML escalations and Audit log, no new application, approval or booking link', () => {
    const labels = navFor('COMPLIANCE').flatMap((g) => g.items.map((i) => i.label));
    expect(labels).toEqual(expect.arrayContaining(['AML escalations', 'Audit log']));
    for (const role of ['LOAN_OFFICER', 'APPROVER', 'CREDIT_RISK'] as const) expect(local(role)).not.toContain('/aml');
  });

  it('spec home-loan-committee "Loan officer has no Committee link" and partner-intake "Approver has no Intake link"', () => {
    expect(local('LOAN_OFFICER')).not.toContain('/committee');
    expect(local('APPROVER')).toContain('/committee');
    expect(local('APPROVER')).not.toContain('/intake');
    expect(local('LOAN_OFFICER')).toContain('/intake');
  });
});

/** Spec reporting "Reports navigation and sign-in" (the sidebar half; the 403 is in apps/api/test/reports.e2e-spec.ts). */
describe('spec reporting: Reports navigation', () => {
  const reports = (role: Role) => navFor(role).find((g) => g.group === 'Reports');

  it('the Reports group shows the five reports to the six report roles only', () => {
    for (const role of ['LOAN_OFFICER', 'APPROVER', 'COLLECTIONS', 'CREDIT_RISK', 'COMPLIANCE', 'TENANT_ADMIN'] as const) {
      expect(reports(role)?.items.map((i) => i.label)).toEqual(['Origination funnel', 'Turnaround and SLA', 'Decision mix', 'Portfolio quality', 'Collections performance']);
    }
  });

  it('Scenario "Credit risk signs in": Home, the Reports group, Decisioning and the Simulated services link, no case work', () => {
    expect(LANDING.CREDIT_RISK).toBe('/home');
    expect(navFor('CREDIT_RISK').map((g) => g.group)).toEqual(['My work', 'Reports', 'Administration', 'Integrations']);
    for (const x of ['/queues', '/applications', '/booking']) expect(local('CREDIT_RISK')).not.toContain(x);
  });

  it('Scenario "Branch officer has no Reports link" and "Loan ops is refused": no Reports group', () => {
    for (const role of ['BRANCH_OFFICER', 'LOAN_OPS'] as const) expect(reports(role)).toBeUndefined();
  });
});

describe('spec home-loan-committee "Committee screen" (F5)', () => {
  it('approvers get the Committee link', () => {
    expect(local('APPROVER')).toContain('/committee');
  });
  it('Scenario "Loan officer has no Committee link": no Committee link for a loan officer (or any role but the approver)', () => {
    for (const role of ['BRANCH_OFFICER', 'LOAN_OFFICER', 'LOAN_OPS'] as const) expect(local(role)).not.toContain('/committee');
  });
});
