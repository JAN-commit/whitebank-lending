import { Reason, Routing } from '@whitebank/decision';
import {
  ActivityInput, avgHoursTenths, collectionsPerformance, completedStages, decisionMix, funnel, FunnelInput, NOT_AVAILABLE, portfolioBuckets, rateTenths, turnaround,
} from './metrics';

const at = (iso: string) => new Date(iso);
const peso = (n: number) => n * 100;

describe('rates from integer counts (spec: Rates from integer counts)', () => {
  it('rounds half up to tenths of a percent: 2 of 3 is 667', () => {
    expect(rateTenths(2, 3)).toBe(667);
    expect(rateTenths(1, 3)).toBe(333);
    expect(rateTenths(1, 8)).toBe(125); // 12.5% exactly
    expect(rateTenths(1, 1600)).toBe(1); // 0.0625% -> 0.1 (half up)
  });
  it('returns null, not 0, when the denominator is zero', () => {
    expect(rateTenths(0, 0)).toBeNull();
    expect(decisionMix([], []).straightThroughRate).toBeNull();
  });
  it('averages hours in tenths, half up', () => {
    expect(avgHoursTenths(3 * 3_600_000, 1)).toBe(30);
    expect(avgHoursTenths(5 * 3_600_000, 2)).toBe(25);
    expect(avgHoursTenths(0, 0)).toBeNull();
  });
});

describe('origination funnel (LND-RPT-001)', () => {
  it('counts by channel and product, with totals', () => {
    const apps: FunnelInput[] = [
      { channel: 'BRANCH', productCode: 'PL', productName: 'Personal loan', submitted: true, approved: true, declined: false, booked: true },
      { channel: 'EMAIL_INTAKE', productCode: 'PL', productName: 'Personal loan', submitted: false, approved: false, declined: false, booked: false },
    ];
    const r = funnel(apps);
    const branch = r.rows.find((x) => x.channel === 'BRANCH')!;
    const email = r.rows.find((x) => x.channel === 'EMAIL_INTAKE')!;
    expect(branch).toMatchObject({ started: 1, submitted: 1, approved: 1, booked: 1, submitToBookedRate: 1000 });
    expect(email).toMatchObject({ started: 1, submitted: 0, submitToBookedRate: null });
    expect(r.total).toMatchObject({ started: 2, submitted: 1, booked: 1 });
  });
});

describe('turnaround and SLA (LND-RPT-002)', () => {
  const act = (applicationId: string, fromStatus: string | null, toStatus: string, iso: string, actorName = 'System', actorRole = 'SYSTEM'): ActivityInput =>
    ({ applicationId, fromStatus, toStatus, actorName, actorRole, createdAt: at(iso) });

  it('one referred stage of 3 hours is within the 8 hour target, credited to the officer who moved it on', () => {
    const stages = completedStages([
      act('a', 'SUBMITTED', 'REFERRED', '2026-11-27T09:00:00Z'),
      act('a', 'REFERRED', 'RECOMMENDED', '2026-11-27T12:00:00Z', 'Paolo Tan', 'LOAN_OFFICER'),
    ]);
    const r = turnaround(stages);
    expect(r.byStage.find((s) => s.status === 'REFERRED')).toEqual({ status: 'REFERRED', completed: 1, avgHoursTenths: 30, targetHours: 8, withinTarget: 1, withinTargetRate: 1000 });
    expect(r.byTeam.find((t) => t.key === 'LOAN_OFFICER')).toMatchObject({ completed: 1, withinTarget: 1 });
    expect(r.byUser.find((u) => u.key === 'Paolo Tan')).toMatchObject({ team: 'LOAN_OFFICER', completed: 1 });
  });

  it('a 10 hour referred stage is completed but not within target', () => {
    const r = turnaround(completedStages([
      act('a', 'SUBMITTED', 'REFERRED', '2026-11-27T00:00:00Z'),
      act('a', 'REFERRED', 'RECOMMENDED', '2026-11-27T10:00:00Z', 'Paolo Tan', 'LOAN_OFFICER'),
    ]));
    expect(r.byStage.find((s) => s.status === 'REFERRED')).toMatchObject({ completed: 1, withinTarget: 0, withinTargetRate: 0 });
  });

  it('ignores stages still open and rows that do not change status', () => {
    const stages = completedStages([
      act('a', null, 'DRAFT', '2026-11-27T00:00:00Z'),
      act('a', 'DRAFT', 'DRAFT', '2026-11-27T00:30:00Z'), // consent edit
      act('a', 'DRAFT', 'REFERRED', '2026-11-27T01:00:00Z'),
    ]);
    expect(stages.map((s) => s.status)).toEqual(['DRAFT']);
    expect(stages[0].targetHours).toBeNull();
  });
});

describe('decision mix (LND-RPT-003)', () => {
  const reasons = (...codes: string[]): Reason[] => codes.map((code) => ({ code, message: `msg ${code}` }));
  const live = (status: Routing['status']): Routing => ({ mode: 'LIVE', killSwitch: false, status, reason: null });

  it('uses the latest decision of each application: outage then approve counts once as auto-approve', () => {
    const r = decisionMix([
      { applicationId: 'a', sequence: 1, outcome: 'PENDING_MANUAL_REVIEW', reasons: reasons('RF_BUREAU_UNAVAILABLE'), routing: live('PENDING_MANUAL_REVIEW') },
      { applicationId: 'a', sequence: 2, outcome: 'APPROVE', reasons: [], routing: live('APPROVED') },
    ], []);
    expect(r).toMatchObject({ decided: 1, autoApprove: 1, pendingManualReview: 0, straightThroughRate: 1000 });
    expect(r.routeShares).toEqual({ autoApprove: 1000, autoDecline: 0, referredByEngine: 0, referredByAutomation: 0, pendingManualReview: 0 });
  });

  it('an engine APPROVE under the kill switch is referred by the automation setting, not straight-through', () => {
    const r = decisionMix([{
      applicationId: 'a', sequence: 1, outcome: 'APPROVE', reasons: [],
      routing: { mode: 'LIVE', killSwitch: true, status: 'REFERRED', reason: 'Kill switch on: all cases go to manual review (engine recommends approve)' },
    }], []);
    expect(r).toMatchObject({ autoApprove: 0, referredByAutomation: 1, referredByEngine: 0, straightThroughRate: 0 });
  });

  it('a record without routing (before automation settings) is treated as LIVE', () => {
    const r = decisionMix([
      { applicationId: 'a', sequence: 1, outcome: 'APPROVE', reasons: [], routing: null },
      { applicationId: 'b', sequence: 1, outcome: 'REFER', reasons: reasons('RF_GREY_SCORE'), routing: null },
      { applicationId: 'c', sequence: 1, outcome: 'DECLINE', reasons: reasons('KO_SANCTIONS'), routing: null },
    ], []);
    expect(r).toMatchObject({ autoApprove: 1, referredByEngine: 1, autoDecline: 1, decided: 3, straightThroughRate: 333 });
    expect(r.reasonCodes).toEqual([{ code: 'KO_SANCTIONS', count: 1 }, { code: 'RF_GREY_SCORE', count: 1 }]);
  });

  it('groups reasons by code, not by one case\'s message', () => {
    const r = decisionMix([
      { applicationId: 'a', sequence: 1, outcome: 'DECLINE', reasons: [{ code: 'DC_LOW_SCORE', message: 'Score 520 is below the minimum 550' }], routing: null },
      { applicationId: 'b', sequence: 1, outcome: 'DECLINE', reasons: [{ code: 'DC_LOW_SCORE', message: 'Score 563 is below the minimum 600' }], routing: null },
    ], []);
    expect(r.reasonCodes).toEqual([{ code: 'DC_LOW_SCORE', count: 2 }]);
  });

  it('counts overrides with their reason code', () => {
    const r = decisionMix([], [
      { applicationId: 'a', isOverride: true, overrideReasonCode: 'OVR_INCOME_VERIFIED' },
      { applicationId: 'b', isOverride: false, overrideReasonCode: null },
    ]);
    expect(r).toMatchObject({ withRecommendation: 2, overridden: 1, overrideRate: 500 });
    expect(r.overrideReasons).toEqual([{ code: 'OVR_INCOME_VERIFIED', count: 1 }]);
    expect(r.autoApprovedPerformance.available).toBe(false);
  });

  it('an override stored without a reason code is returned as code NONE (the screen reads "No reason code")', () => {
    const r = decisionMix([], [{ applicationId: 'a', isOverride: true, overrideReasonCode: null }]);
    expect(r.overrideReasons).toEqual([{ code: 'NONE', count: 1 }]);
  });
});

describe('portfolio quality (LND-RPT-004)', () => {
  it('buckets from the feed leave out written-off and current accounts and add up', () => {
    const r = portfolioBuckets([
      { bucket: '1-30', status: 'DELINQUENT', outstandingCentavos: peso(10_000) },
      { bucket: '31-60', status: 'RESTRUCTURED', outstandingCentavos: peso(20_000) },
      { bucket: '90+', status: 'DELINQUENT', outstandingCentavos: peso(50_000) },
      { bucket: '90+', status: 'WRITTEN_OFF', outstandingCentavos: peso(70_000) },
      { bucket: 'Current', status: 'RESTRUCTURED', outstandingCentavos: peso(74_210) }, // back to 0 days past due
    ]);
    expect(r.buckets).toEqual([
      { bucket: '1-30', accounts: 1, outstandingCentavos: 1_000_000 },
      { bucket: '31-60', accounts: 1, outstandingCentavos: 2_000_000 },
      { bucket: '61-90', accounts: 0, outstandingCentavos: 0 },
      { bucket: '90+', accounts: 1, outstandingCentavos: 5_000_000 },
    ]);
    expect(r.total).toEqual({ bucket: 'Total', accounts: 3, outstandingCentavos: 8_000_000 });
    expect(r.dpd90OutstandingCentavos).toBe(5_000_000);
  });
  it('roll rates are not available, with a reason naming the missing monthly history', () => {
    expect(NOT_AVAILABLE.rollRates.available).toBe(false);
    expect(NOT_AVAILABLE.rollRates.reason).toMatch(/month-end delinquency history/);
    expect(NOT_AVAILABLE.nplRatio.available).toBe(false);
    expect(NOT_AVAILABLE.vintageCurves.available).toBe(false);
  });
});

describe('collections performance (LND-RPT-005)', () => {
  const accounts = [
    { id: 'a', status: 'DELINQUENT', bucket: '1-30' }, { id: 'b', status: 'DELINQUENT', bucket: '31-60' }, { id: 'c', status: 'RESTRUCTURED', bucket: '61-90' },
    { id: 'd', status: 'DELINQUENT', bucket: '90+' }, { id: 'e', status: 'WRITTEN_OFF', bucket: '90+' },
    { id: 'f', status: 'RESTRUCTURED', bucket: 'Current' }, // restructured and back to 0 days past due: not delinquent
  ];
  it('contact rate: reached 1 of 4 delinquent accounts is 250', () => {
    const r = collectionsPerformance(accounts, [
      { accountId: 'a', channel: 'CALL', outcome: 'SPOKE_TO_BORROWER', automated: false },
      { accountId: 'a', channel: 'CALL', outcome: 'SPOKE_TO_BORROWER', automated: false }, // same account twice
      { accountId: 'b', channel: 'CALL', outcome: 'NO_ANSWER', automated: false },
      { accountId: 'c', channel: 'SMS', outcome: null, automated: true },
      { accountId: 'e', channel: 'CALL', outcome: 'SPOKE_TO_BORROWER', automated: false }, // written off, not counted
      { accountId: 'f', channel: 'CALL', outcome: 'SPOKE_TO_BORROWER', automated: false }, // current again, not counted
    ], 0, 0, 0);
    expect(r).toMatchObject({ delinquentAccounts: 4, contactedAccounts: 1, contactRate: 250 });
  });
  it('recovery rate: PHP 25,000 recovered on PHP 100,000 written off is 250', () => {
    const r = collectionsPerformance(accounts, [], 2, peso(100_000), peso(25_000));
    expect(r).toMatchObject({ writtenOffCentavos: 10_000_000, recoveredCentavos: 2_500_000, recoveryRate: 250, promisesRecorded: 2 });
    expect(r.promiseKeptRate.available).toBe(false);
    expect(r.cureRate.available).toBe(false);
  });
});

describe('one delinquency definition for portfolio and collections', () => {
  it('portfolio total and collections delinquent count agree on the same feed', () => {
    const feed = [
      { id: 'a', bucket: '1-30', status: 'DELINQUENT', outstandingCentavos: 100 },
      { id: 'b', bucket: 'Current', status: 'RESTRUCTURED', outstandingCentavos: 200 },
      { id: 'c', bucket: '90+', status: 'WRITTEN_OFF', outstandingCentavos: 300 },
      { id: 'd', bucket: '90+', status: 'RESTRUCTURED', outstandingCentavos: 400 },
    ];
    expect(portfolioBuckets(feed).total.accounts).toBe(2);
    expect(collectionsPerformance(feed, [], 0, 0, 0).delinquentAccounts).toBe(2);
  });
});
