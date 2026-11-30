import { describe, expect, it } from 'vitest';
import { can, canOpen, noteFor, NOTE, screensFor, type CaseAction, type PermissionCase, type PermissionUser } from './can';
import type { Status } from './types';

/**
 * Spec permission-aware-actions (revamp-ui) and loan-booking "Back office disables the action for loan ops".
 * Cosmetic rules only: the API gate is proven in apps/api/test/security.e2e-spec.ts.
 */
const pesos = (n: number) => n * 100;
const paolo: PermissionUser = { id: 'u-paolo', role: 'LOAN_OFFICER', authorityLimitCentavos: null };
const rina: PermissionUser = { id: 'u-rina', role: 'APPROVER', authorityLimitCentavos: pesos(1_000_000) };
const miguel: PermissionUser = { id: 'u-miguel', role: 'APPROVER', authorityLimitCentavos: pesos(150_000) };
const marco: PermissionUser = { id: 'u-marco', role: 'LOAN_OPS', authorityLimitCentavos: null };
const ella: PermissionUser = { id: 'u-ella', role: 'LOAN_OPS', authorityLimitCentavos: null };

const kase = (status: Status, over: Partial<PermissionCase> = {}): PermissionCase => ({
  application: { status },
  recommendations: [{ officerId: paolo.id, action: 'APPROVE', amountCentavos: pesos(300_000), active: true }],
  booking: null,
  ...over,
});
const recommended = (amount: number, action = 'APPROVE', officerId = paolo.id) =>
  kase('RECOMMENDED', { recommendations: [{ officerId, action, amountCentavos: action === 'DECLINE' ? null : amount, active: true }] });

const ALL: CaseAction[] = ['editDraft', 'retryDecision', 'requestInfo', 'recommend', 'simulateUpload', 'recordAcceptance', 'approve', 'decline', 'return', 'prepareBooking', 'confirmBooking', 'retryBooking'];
const shown = (u: PermissionUser, c: PermissionCase) => ALL.filter((a) => can(u, a, c).show);

describe('can() - spec permission-aware-actions', () => {
  it('Scenario "Same answer on every screen": the decision is pure, the same inputs give the same result', () => {
    const c = kase('RECOMMENDED');
    expect(can(paolo, 'approve', c)).toEqual(can(paolo, 'approve', structuredClone(c)));
    expect(can(paolo, 'approve', c).show).toBe(false);
  });

  it('Scenario "Loan officer on a recommended case": no approve, decline or return', () => {
    const c = kase('RECOMMENDED');
    for (const a of ['approve', 'decline', 'return'] as const) expect(can(paolo, a, c)).toEqual({ show: false, reason: 'role' });
  });

  it('Scenario "Loan operations user on a booking another user prepared": Marco sees confirm and retry on Ella\'s booking, no note', () => {
    for (const status of ['BOOKING_PENDING_CHECK', 'BOOKING_FAILED'] as const) {
      const c = kase(status, { booking: { preparedById: ella.id } });
      const action = status === 'BOOKING_FAILED' ? 'retryBooking' : 'confirmBooking';
      expect(can(marco, action, c)).toEqual({ show: true });
      expect(noteFor(marco, ['confirmBooking', 'retryBooking'], c)).toBeNull();
    }
  });

  it('Scenario "No booking before approval": loan ops gets no booking action on a recommended case', () => {
    expect(shown(marco, kase('RECOMMENDED'))).toEqual([]);
    expect(can(marco, 'prepareBooking', kase('RECOMMENDED'))).toEqual({ show: false, reason: 'status' });
    expect(can(marco, 'prepareBooking', kase('READY_FOR_BOOKING')).show).toBe(true);
  });

  it('Scenario "No approve when the officer recommended decline": decline and return shown, approve not', () => {
    const c = recommended(0, 'DECLINE');
    expect(can(rina, 'approve', c)).toEqual({ show: false, reason: 'recommendation' });
    expect(can(rina, 'decline', c).show).toBe(true);
    expect(can(rina, 'return', c).show).toBe(true);
  });

  it('Scenario "Declined case is read-only": no action for any role', () => {
    for (const u of [paolo, rina, miguel, marco, ella]) expect(shown(u, kase('DECLINED'))).toEqual([]);
  });

  it('Scenario "Loan operations user prepared the booking": no confirm or retry, maker note shown', () => {
    for (const [status, action] of [['BOOKING_PENDING_CHECK', 'confirmBooking'], ['BOOKING_FAILED', 'retryBooking']] as const) {
      expect(can(ella, action, kase(status, { booking: { preparedById: ella.id } }))).toEqual({ show: false, reason: 'maker', note: NOTE.makerBooking });
    }
    expect(NOTE.makerBooking).toBe('You prepared this booking. Another loan operations user must confirm.');
  });

  it('maker-checker is the booking rule after status, as in the API', () => {
    expect(can(marco, 'confirmBooking', kase('BOOKING_PENDING_CHECK', { booking: { preparedById: marco.id } })).reason).toBe('maker');
  });

  it('Ella on a booking Marco prepared can confirm it', () => {
    expect(can(ella, 'confirmBooking', kase('BOOKING_PENDING_CHECK', { booking: { preparedById: marco.id } }))).toEqual({ show: true });
  });

  it('Scenario "Recommender holds the approver role": approve, decline and return hidden for maker-checker', () => {
    const recommender: PermissionUser = { id: 'u-dual', role: 'APPROVER', authorityLimitCentavos: pesos(1_000_000) };
    const c = recommended(pesos(300_000), 'APPROVE', recommender.id);
    for (const a of ['approve', 'decline', 'return'] as const) {
      expect(can(recommender, a, c)).toEqual({ show: false, reason: 'maker', note: 'You prepared this case. Another approver must decide.' });
    }
  });

  it('Scenario "Above the limit": PHP 400,000 for a PHP 150,000 approver hides approve, decline and return with the limit note', () => {
    const c = recommended(pesos(400_000));
    for (const a of ['approve', 'decline', 'return'] as const) {
      expect(can(miguel, a, c)).toEqual({ show: false, reason: 'limit', note: 'Above your approval limit. Needs a higher approver.' });
    }
    expect(noteFor(miguel, ['approve', 'decline', 'return'], c)).toBe(NOTE.limit);
  });

  it('Scenario "Exactly at the limit": PHP 150,000 for a PHP 150,000 approver shows all three', () => {
    const c = recommended(pesos(150_000));
    for (const a of ['approve', 'decline', 'return'] as const) expect(can(miguel, a, c)).toEqual({ show: true });
    expect(noteFor(miguel, ['approve', 'decline', 'return'], c)).toBeNull();
  });

  it('an approver with no limit on file is treated as limit zero, as the API does', () => {
    expect(can({ ...rina, authorityLimitCentavos: null }, 'approve', recommended(pesos(20_000))).reason).toBe('limit');
  });

  it('role and status notes stay silent: nothing is shown in place of a button the user could never have', () => {
    expect(noteFor(paolo, ['approve', 'decline', 'return'], kase('RECOMMENDED'))).toBeNull();
  });
});

describe('screensFor() - spec permission-aware-actions', () => {
  it('Scenario "Navigation for an approver": no new application, booking or disbursement screen', () => {
    const s = screensFor('APPROVER');
    expect(s).toContain('/approvals');
    for (const x of ['/applications/new', '/booking', '/disbursements'] as const) expect(s).not.toContain(x);
  });

  it('only the tenant admin opens the simulators (spec simulator-control)', () => {
    for (const r of ['TENANT_ADMIN'] as const) expect(canOpen(r, '/simulators')).toBe(true);
    for (const r of ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'COMPLIANCE', 'CREDIT_RISK', 'COLLECTIONS'] as const) expect(canOpen(r, '/simulators')).toBe(false);
  });

  it('Scenario "Navigation for the restored roles": no new application, approval or booking screen for Diane, Celia or Jun', () => {
    for (const r of ['COMPLIANCE', 'CREDIT_RISK', 'COLLECTIONS'] as const) {
      const s = screensFor(r);
      expect(s).toContain('/home');
      for (const x of ['/applications/new', '/approvals', '/booking', '/disbursements', '/exceptions', '/queues'] as const) expect(s).not.toContain(x);
    }
  });

  it('the report screens follow the API report roles (spec reporting "Report access by role")', () => {
    for (const r of ['LOAN_OFFICER', 'APPROVER', 'COLLECTIONS', 'CREDIT_RISK', 'COMPLIANCE', 'TENANT_ADMIN'] as const) expect(canOpen(r, '/reports/funnel')).toBe(true);
    for (const r of ['BRANCH_OFFICER', 'LOAN_OPS'] as const) expect(canOpen(r, '/reports/funnel')).toBe(false);
  });
});
