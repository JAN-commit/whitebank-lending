import { describe, expect, it } from 'vitest';
import type { Status, User } from '@whitebank/ui/types';
import { describeError } from '@whitebank/ui/errors';
import { networkError } from '@whitebank/ui/api';
import { collectionsHome, complianceHome, governanceHome, homeModel, nextListState, primaryActionFor } from './home';
import type { QueueItem } from './types-list';

/** Spec staff-home (revamp-ui). Same helpers as the sidebar and queues, so the numbers agree with them. */
const pesos = (n: number) => n * 100;
const rina: User = { id: 'u-rina', email: 'rina.aquino@whitebank.test', name: 'Rina Aquino', role: 'APPROVER', authorityLimitCentavos: pesos(1_000_000) };
const marco: User = { id: 'u-marco', email: 'marco.bautista@whitebank.test', name: 'Marco Bautista', role: 'LOAN_OPS', authorityLimitCentavos: null };
const paolo: User = { id: 'u-paolo', email: 'paolo.tan@whitebank.test', name: 'Paolo Tan', role: 'LOAN_OFFICER', authorityLimitCentavos: null };
const celia: User = { id: 'u-celia', email: 'celia.ortiz@whitebank.test', name: 'Celia Ortiz', role: 'CREDIT_RISK', authorityLimitCentavos: null };
const diane: User = { id: 'u-diane', email: 'diane.yu@whitebank.test', name: 'Diane Yu', role: 'COMPLIANCE', authorityLimitCentavos: null };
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

  it('Scenario "Loan operations Home": bookings to prepare, to check and exceptions, no approval count', () => {
    const m = homeModel(marco, [item('a', 'READY_FOR_BOOKING'), item('b', 'BOOKING_FAILED'), item('c', 'RECOMMENDED'), item('d', 'BOOKING_PENDING_CHECK')]);
    expect(m.tiles.map((t) => [t.label, t.value])).toEqual([['Bookings to prepare', 1], ['Bookings to check', 1], ['Booking exceptions', 1]]);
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

  it('Scenario "Cases cannot load": the list shows "Cannot reach the server" (with a retry on screen) instead of rows', () => {
    const err = networkError();
    const st = nextListState(null, err, []);
    expect(st).toEqual({ loading: false, error: err, empty: false });
    expect(describeError(st.error).title).toBe('Cannot reach the server');
    expect(nextListState(null, null, [])).toMatchObject({ loading: true });
    expect(nextListState([], null, [])).toMatchObject({ empty: 'Nothing waiting for you' });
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

  it('Scenario "No queue by stage for credit risk": Celia gets no queue by stage, no case tiles and no next cases', () => {
    const m = homeModel(celia, [item('a', 'REFERRED', 3), item('b', 'RECOMMENDED', 2)]);
    expect(m.caseWork).toBe(false);
    expect(m.stages).toEqual([]);
    expect(m.tiles).toEqual([]);
    expect(m.next).toEqual([]);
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
  it('Scenario "Loan operations Home action": opens Booking for loan ops', () => {
    expect(primaryActionFor(marco.role).screen).toBe('/booking');
  });
});

describe('Home primary action for the restored roles', () => {
  it('Scenario "Compliance Home action": opens AML escalations, never New application', () => {
    expect(primaryActionFor('COMPLIANCE')).toEqual({ screen: '/aml', label: 'Open AML escalations' });
    expect(homeModel(diane, []).shortcuts.map((x) => x.screen)).not.toContain('/applications/new');
  });
  it('Scenario "Credit risk Home action": opens Decisioning', () => {
    expect(primaryActionFor('CREDIT_RISK')).toEqual({ screen: '/decisioning', label: 'Open Decisioning' });
  });
  it('Scenario "Tenant admin Home action": opens Decisioning, never New application', () => {
    const leo: User = { id: 'u-leo', email: 'leo.santiago@whitebank.test', name: 'Leo Santiago', role: 'TENANT_ADMIN', authorityLimitCentavos: null };
    expect(primaryActionFor('TENANT_ADMIN').screen).toBe('/decisioning');
    expect(homeModel(leo, []).shortcuts.map((x) => x.screen)).not.toContain('/applications/new');
  });
  it('Scenario "Collections Home action": opens the collector queue', () => {
    expect(primaryActionFor('COLLECTIONS')).toEqual({ screen: '/collections/queue', label: 'Open collector queue' });
  });
});

/** Spec staff-home "Home for the restored roles". */
describe('Home for the restored roles', () => {
  it('Scenario "Compliance Home": one open AML escalation and no "Next cases to act on" list', () => {
    expect(complianceHome([{ status: 'OPEN' }, { status: 'EXPORTED' }])).toEqual({ kind: 'compliance', openEscalations: 1 });
    const m = homeModel(diane, [item('a', 'REFERRED', 3)]);
    expect(m.caseWork).toBe(false);
    expect(m.next).toEqual([]);
  });

  it('Scenario "Collections Home before the feed": says no delinquent accounts are loaded yet and offers "Load feed"', () => {
    const buckets = ['1-30', '31-60', '61-90', '90+'].map((bucket) => ({ bucket, accounts: 0, outstandingCentavos: 0 }));
    expect(collectionsHome({ asOfDate: '2026-11-30', buckets, lastFeed: null }, [])).toEqual({
      kind: 'collections', feedLoaded: false, message: 'No delinquent accounts are loaded yet', action: 'Load feed',
    });
  });

  it('collections Home after the feed: delinquent accounts by bucket and promises due today', () => {
    const buckets = [{ bucket: '1-30', accounts: 2, outstandingCentavos: 100 }, { bucket: '90+', accounts: 1, outstandingCentavos: 50 }];
    const h = collectionsHome({ asOfDate: '2026-11-30', buckets, lastFeed: { feedRef: 'F-1' } }, [
      { promise: { promisedDate: '2026-11-30' } }, { promise: { promisedDate: '2026-12-02' } }, { promise: null },
    ]);
    expect(h).toEqual({ kind: 'collections', feedLoaded: true, delinquentAccounts: 3, buckets, promisesDueToday: 1 });
  });

  it('credit risk and tenant admin Home: rule sets in review and the automation state', () => {
    expect(governanceHome({
      product: { automationMode: 'SHADOW', killSwitch: true },
      ruleSets: [{ version: 'PL-RS-2', status: 'PUBLISHED' }, { version: 'PL-RS-3', status: 'IN_REVIEW' }],
    })).toEqual({ kind: 'governance', inReview: ['PL-RS-3'], automationMode: 'SHADOW', killSwitch: true });
  });
});
