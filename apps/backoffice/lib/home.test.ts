import { describe, expect, it } from 'vitest';
import type { Status, User } from '@whitebank/ui/types';
import { homeModel, primaryActionFor } from './home';
import type { QueueItem } from './types-list';

/** Spec staff-home (revamp-ui). Same helpers as the sidebar and queues, so the numbers agree with them. */
const pesos = (n: number) => n * 100;
const rina: User = { id: 'u-rina', email: 'rina.aquino@whitebank.test', name: 'Rina Aquino', role: 'APPROVER', authorityLimitCentavos: pesos(1_000_000) };
const marco: User = { id: 'u-marco', email: 'marco.bautista@whitebank.test', name: 'Marco Bautista', role: 'LOAN_OPS', authorityLimitCentavos: null };
const paolo: User = { id: 'u-paolo', email: 'paolo.tan@whitebank.test', name: 'Paolo Tan', role: 'LOAN_OFFICER', authorityLimitCentavos: null };
const item = (id: string, status: Status, hoursLeft?: number, amount = pesos(300_000)) => ({
  id, status, createdById: 'u-x', recommendation: status === 'RECOMMENDED' ? { action: 'APPROVE', amountCentavos: amount } : null,
  sla: hoursLeft === undefined ? null : { hoursLeft, state: hoursLeft < 0 ? 'BREACHED' : 'OK' },
}) as unknown as QueueItem;
const tile = (m: ReturnType<typeof homeModel>, key: string) => m.tiles.find((t) => t.key === key);

describe('homeModel', () => {
  it('Scenario "Approver Home": two cases waiting, with her limit', () => {
    const m = homeModel(rina, [item('a', 'RECOMMENDED', 3), item('b', 'RECOMMENDED', 5), item('c', 'REFERRED', 1)]);
    expect(tile(m, 'waiting')).toMatchObject({ label: 'Waiting for your approval', value: 2 });
    expect(m.limitCentavos).toBe(pesos(1_000_000));
  });

  it('Scenario "Loan operations Home": bookings to prepare and exceptions, no approval count', () => {
    const m = homeModel(marco, [item('a', 'READY_FOR_BOOKING'), item('b', 'BOOKING_FAILED'), item('c', 'RECOMMENDED')]);
    expect(m.tiles.map((t) => [t.label, t.value])).toEqual([['Bookings to prepare', 1], ['Booking exceptions', 1]]);
    expect(m.tiles.some((t) => /approval/i.test(t.label))).toBe(false);
    expect(m.limitCentavos).toBeNull();
  });

  it('Scenario "Queue has cases": seven in the queue, five listed, closest to its SLA first', () => {
    const hours = [8, -2, 5, 30, 1, 12, 3];
    const m = homeModel(paolo, hours.map((h, i) => item(`r${i}`, 'REFERRED', h)));
    expect(m.next).toHaveLength(5);
    expect(m.next.map((a) => a.sla?.hoursLeft)).toEqual([-2, 1, 3, 5, 8]);
    expect(m.more).toBe(2);
  });

  it('Scenario "Nothing to do": an approver with nothing waiting gets an empty list', () => {
    const m = homeModel(rina, [item('a', 'REFERRED')]);
    expect(m.next).toEqual([]);
    expect(tile(m, 'waiting')?.value).toBe(0);
  });

  it('Scenario "Approver shortcuts": no new application, booking or disbursement shortcut', () => {
    const s = homeModel(rina, []).shortcuts.map((x) => x.screen);
    expect(s).toContain('/approvals');
    for (const x of ['/applications/new', '/booking', '/disbursements', '/home'] as const) expect(s).not.toContain(x);
  });

  it('Scenario "Queue by stage": the queue counted per stage, in lifecycle order', () => {
    const m = homeModel(paolo, [item('a', 'APPROVED', 20), item('b', 'REFERRED', 3), item('c', 'PENDING_MANUAL_REVIEW', 2), item('d', 'RECOMMENDED')]);
    expect(m.stages).toEqual([{ key: 'review', label: 'Review', count: 2 }, { key: 'offer', label: 'Offer', count: 1 }]);
    expect(homeModel(rina, []).stages).toEqual([]);
  });
});

/** Spec staff-home (polish-ui-production) "Home has one primary action for the role". */
describe('Home primary action', () => {
  it('Scenario "Loan officer Home action": New application', () => {
    expect(primaryActionFor(paolo.role)).toEqual({ screen: '/applications/new', label: 'New application' });
    expect(primaryActionFor('BRANCH_OFFICER').screen).toBe('/applications/new');
  });
  it('Scenario "Approver Home action": opens Approvals, never New application', () => {
    expect(primaryActionFor(rina.role).screen).toBe('/approvals');
  });
  it('Scenario "Loan operations Home action": opens Booking for loan ops and the supervisor', () => {
    expect(primaryActionFor(marco.role).screen).toBe('/booking');
    expect(primaryActionFor('LOAN_OPS_SUPERVISOR').screen).toBe('/booking');
  });
});
