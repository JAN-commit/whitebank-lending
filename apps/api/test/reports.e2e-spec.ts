import { pesos } from '@whitebank/shared';
import { CollectionAccount, CollectionContact, Recovery, WriteOff } from '@whitebank/base';
import type { Outcome, Routing } from '@whitebank/decision';
import { Harness, key, U, Who } from './helpers';

/**
 * Spec reporting (PRD LND-RPT-001 to 005). Each test is named after its Scenario. The F7 collections and F8 routing
 * modules are built in other tracks, so feed accounts, contacts, write-offs, recoveries and decision routing are
 * written straight to their tables here; the reports only read them.
 */
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const REPORTS = ['funnel', 'turnaround', 'decisions', 'portfolio', 'collections'];
const get = (who: Who, report: string) => h.as(who, 'get', `/reports/${report}`);
const HOUR = 3_600_000;

/** A decision record on an existing application, with the routing F8 would store (null = before routing). */
async function decision(applicationId: string, sequence: number, outcome: Outcome, reasons: { code: string; message: string }[], routing: Routing | null) {
  await h.ds.query(
    `INSERT INTO decision_records (application_id, sequence, rule_set_version, engine_version, outcome, score, grade, inputs, result, routing)
     VALUES ($1, $2, 'PL-RS-2', 'engine-1.2.0', $3, NULL, NULL, '{}'::jsonb, $4::jsonb, $5::jsonb)`,
    [applicationId, sequence, outcome, JSON.stringify({ outcome, reasons }), routing === null ? null : JSON.stringify(routing)],
  );
}

let loanNo = 0;
/** A feed account as the core delinquency feed would place it (F7 table). */
async function feedAccount(status: CollectionAccount['status'], bucket: string, outstandingPesos = 10_000) {
  loanNo++;
  return h.ds.getRepository(CollectionAccount).save({
    loanNo: `LN-TEST-${String(loanNo).padStart(4, '0')}`, borrowerName: 'Test Borrower', productCode: 'PL', principalCentavos: pesos(outstandingPesos),
    outstandingCentavos: pesos(outstandingPesos), overdueCentavos: 0, daysPastDue: bucket === 'Current' ? 0 : 45, bucket, phoneMasked: '0917***0000',
    strategy: 'Standard', nextAction: 'Call', status, feedRef: 'FEED-TEST', feedAsOf: '2026-11-30',
  });
}

async function reachedCall(accountId: string, outcome = 'SPOKE_TO_BORROWER') {
  await h.ds.getRepository(CollectionContact).save({
    accountId, channel: 'CALL', outcome, summary: 'Test call', note: null, byName: 'Jun Ramos', byUserId: null, automated: false,
    contactedAt: new Date(), simulatedAt: null, contactDate: '2026-11-30',
  });
}

async function userId(who: Who) {
  const [u] = await h.ds.query(`SELECT id FROM users WHERE lower(email) = lower($1)`, [U[who]]);
  return u.id as string;
}

describe('spec reporting: Report access by role', () => {
  it('Scenario "Allowed role reads a report": credit risk gets 200 with the funnel report', async () => {
    const res = await get('celia', 'funnel');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ rows: expect.any(Array), total: expect.objectContaining({ started: 0 }) });
    expect(typeof res.body.asOf).toBe('string');
  });

  it('the six PRD 4.1 report roles read every report', async () => {
    for (const who of ['paolo', 'rina', 'jun', 'celia', 'diane', 'leo'] as const) {
      for (const r of REPORTS) expect({ who, r, status: (await get(who, r)).status }).toEqual({ who, r, status: 200 });
    }
  });

  it('Scenario "Branch officer is refused": every report returns 403', async () => {
    for (const r of REPORTS) {
      const res = await get('grace', r);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN_ROLE');
    }
  });

  it('Scenario "Loan ops is refused": GET /reports/decisions returns 403', async () => {
    const res = await get('marco', 'decisions');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN_ROLE');
  });

  it('Scenario "Loan ops is refused": Ella, also loan operations, gets 403 on GET /reports/funnel', async () => {
    const res = await get('ella', 'funnel');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN_ROLE');
  });

  it('Scenario "No token": GET /reports/portfolio without a bearer token returns 401', async () => {
    expect((await h.http().get('/api/reports/portfolio')).status).toBe(401);
  });

  it('reports are read-only: reading every report writes no case activity row', async () => {
    await h.submitted('CUST-001', 150_000, 24);
    const before = await h.count('case_activities');
    for (const r of REPORTS) await get('celia', r).expect(200);
    expect(await h.count('case_activities')).toBe(before);
  });
});

describe('spec reporting: Rates from integer counts', () => {
  it('Scenario "Rounding": a rate of 2 of 3 is returned as 667', async () => {
    const a = await feedAccount('DELINQUENT', '1-30');
    const b = await feedAccount('DELINQUENT', '31-60');
    await feedAccount('DELINQUENT', '61-90');
    await reachedCall(a.id);
    await reachedCall(b.id);
    const c = (await get('jun', 'collections').expect(200)).body;
    expect(c).toMatchObject({ delinquentAccounts: 3, contactedAccounts: 2, contactRate: 667 });
  });

  it('Scenario "Empty denominator": no decided applications gives a null straight-through rate', async () => {
    const d = (await get('celia', 'decisions').expect(200)).body;
    expect(d.decided).toBe(0);
    expect(d.straightThroughRate).toBeNull();
    expect(d.overrideRate).toBeNull();
  });
});

describe('spec reporting: Origination funnel (LND-RPT-001)', () => {
  it('Scenario "Counts by channel and product": a booked branch loan and an email-intake draft', async () => {
    const id = await h.preparedBooking('CUST-001');
    await h.as('ella', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': key('funnel') }).expect(200);
    const draftId = await h.draft('CUST-003', 100_000, 12);
    await h.ds.query(`UPDATE applications SET channel = 'EMAIL_INTAKE' WHERE id = $1`, [draftId]);

    const f = (await get('celia', 'funnel').expect(200)).body;
    const branch = f.rows.find((r: { channel: string }) => r.channel === 'BRANCH');
    const email = f.rows.find((r: { channel: string }) => r.channel === 'EMAIL_INTAKE');
    expect(branch).toMatchObject({ productCode: 'PL', started: 1, submitted: 1, approved: 1, booked: 1 });
    expect(email).toMatchObject({ productCode: 'PL', started: 1, submitted: 0 });
    expect(f.total).toMatchObject({ started: 2, submitted: 1, booked: 1 });
  });
});

describe('spec reporting: Stage turnaround and SLA (LND-RPT-002)', () => {
  /** Replaces the case history of a draft with a referred stage of `hours`, moved on by Paolo Tan. */
  async function referredStage(hours: number) {
    const id = await h.draft('CUST-002', 200_000, 36);
    const paolo = await userId('paolo');
    await h.ds.query(`DELETE FROM case_activities WHERE application_id = $1`, [id]);
    const start = new Date('2026-11-27T01:00:00Z'); // 09:00 Manila
    await h.ds.query(
      `INSERT INTO case_activities (application_id, actor_id, actor_name, actor_role, action, from_status, to_status, created_at) VALUES
         ($1, NULL, 'Decision engine', 'SYSTEM', 'DECIDED', 'SUBMITTED', 'REFERRED', $2),
         ($1, $3, 'Paolo Tan', 'LOAN_OFFICER', 'RECOMMENDED', 'REFERRED', 'RECOMMENDED', $4)`,
      [id, start, paolo, new Date(start.getTime() + hours * HOUR)],
    );
    return (await get('celia', 'turnaround').expect(200)).body;
  }

  it('Scenario "One referred stage": entered 09:00, recommended 12:00, gives 1 stage of 3.0 hours, target 8, within 1000', async () => {
    const t = await referredStage(3);
    expect(t.byStage.find((s: { status: string }) => s.status === 'REFERRED')).toEqual({
      status: 'REFERRED', completed: 1, avgHoursTenths: 30, targetHours: 8, withinTarget: 1, withinTargetRate: 1000,
    });
  });

  it('Scenario "Stage past its SLA": 10 hours in REFERRED counts as completed but not within target', async () => {
    const t = await referredStage(10);
    expect(t.byStage.find((s: { status: string }) => s.status === 'REFERRED')).toMatchObject({ completed: 1, withinTarget: 0, withinTargetRate: 0 });
  });

  it('Scenario "Credited to the person who moved the case on": counted under team LOAN_OFFICER and under Paolo Tan', async () => {
    const t = await referredStage(3);
    expect(t.byTeam.find((g: { key: string }) => g.key === 'LOAN_OFFICER')).toMatchObject({ completed: 1, withinTarget: 1 });
    expect(t.byUser.find((g: { key: string }) => g.key === 'Paolo Tan')).toMatchObject({ team: 'LOAN_OFFICER', completed: 1 });
  });

  it('Scenario "Open case past its SLA": a case that entered REFERRED 9 hours ago shows REFERRED with 1', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    await h.ds.query(`UPDATE applications SET status_changed_at = now() - interval '9 hours' WHERE id = $1 AND status = 'REFERRED'`, [id]);
    const t = (await get('celia', 'turnaround').expect(200)).body;
    expect(t.openPastSla).toEqual([{ status: 'REFERRED', count: 1 }]);
  });
});

describe('spec reporting: Decision routing mix (LND-RPT-003)', () => {
  const live = (status: Routing['status']): Routing => ({ mode: 'LIVE', killSwitch: false, status, reason: null });

  it('Scenario "Latest decision wins": pending manual review then approve on retry counts once, as auto-approve, share 1000', async () => {
    const id = await h.draft('CUST-001', 150_000, 24);
    await decision(id, 1, 'PENDING_MANUAL_REVIEW', [{ code: 'RF_BUREAU_UNAVAILABLE', message: 'Credit bureau unavailable' }], live('PENDING_MANUAL_REVIEW'));
    await decision(id, 2, 'APPROVE', [], live('APPROVED'));
    const d = (await get('celia', 'decisions').expect(200)).body;
    expect(d).toMatchObject({ decided: 1, autoApprove: 1, pendingManualReview: 0, straightThroughRate: 1000 });
    expect(d.routeShares.autoApprove).toBe(1000);
  });

  it('Scenario "Kill switch is not straight-through": an engine APPROVE routed REFERRED counts as sent to an officer by the automation setting', async () => {
    const id = await h.draft('CUST-001', 150_000, 24);
    await decision(id, 1, 'APPROVE', [], { mode: 'LIVE', killSwitch: true, status: 'REFERRED', reason: 'Kill switch on: all cases go to manual review' });
    const d = (await get('celia', 'decisions').expect(200)).body;
    expect(d).toMatchObject({ decided: 1, autoApprove: 0, referredByAutomation: 1, referredByEngine: 0, straightThroughRate: 0 });
  });

  it('Scenario "Record without routing": routing null and outcome APPROVE counts as auto-approve', async () => {
    const id = await h.draft('CUST-001', 150_000, 24);
    await decision(id, 1, 'APPROVE', [], null);
    const d = (await get('celia', 'decisions').expect(200)).body;
    expect(d).toMatchObject({ decided: 1, autoApprove: 1, straightThroughRate: 1000 });
  });
});

describe('spec reporting: Reasons, overrides and rates (LND-RPT-003)', () => {
  async function counterOffer() {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, {
      action: 'COUNTER_OFFER', amountCentavos: pesos(120_000), tenorMonths: 36, overrideReasonCode: 'OVR_INCOME_VERIFIED', note: 'Statements confirm the salary',
    }).expect(200);
    return id;
  }

  it('Scenario "Override counted with its reason": overridden 1 and OVR_INCOME_VERIFIED 1', async () => {
    await counterOffer();
    const d = (await get('celia', 'decisions').expect(200)).body;
    expect(d).toMatchObject({ withRecommendation: 1, overridden: 1, overrideRate: 1000 });
    expect(d.overrideReasons).toEqual([{ code: 'OVR_INCOME_VERIFIED', count: 1 }]);
    expect(d.autoApprovedPerformance).toMatchObject({ available: false });
  });
});

describe('spec reporting: Reports screens content (API half)', () => {
  it('Scenario "Override without a reason code": the API returns override reason NONE', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, {
      action: 'COUNTER_OFFER', amountCentavos: pesos(120_000), tenorMonths: 36, overrideReasonCode: 'OVR_INCOME_VERIFIED', note: 'Statements confirm the salary',
    }).expect(200);
    await h.ds.query(`UPDATE recommendations SET override_reason_code = NULL WHERE application_id = $1`, [id]);
    const d = (await get('celia', 'decisions').expect(200)).body;
    expect(d.overrideReasons).toEqual([{ code: 'NONE', count: 1 }]);
  });

  it('Scenario "Reasons grouped by code": two DC_LOW_SCORE declines with different messages return one code with count 2', async () => {
    const a = await h.draft('CUST-001', 150_000, 24);
    const b = await h.draft('CUST-003', 100_000, 12);
    await decision(a, 1, 'DECLINE', [{ code: 'DC_LOW_SCORE', message: 'Score 520 is below the minimum' }], null);
    await decision(b, 1, 'DECLINE', [{ code: 'DC_LOW_SCORE', message: 'Score 563 is below the minimum' }], null);
    const d = (await get('celia', 'decisions').expect(200)).body;
    expect(d.reasonCodes).toEqual([{ code: 'DC_LOW_SCORE', count: 2 }]);
    expect(d.autoDecline).toBe(2);
  });
});

describe('spec reporting: One delinquency definition', () => {
  it('Scenario "Restructured loan now current": portfolio total 2 accounts and collections 2 delinquent accounts', async () => {
    await feedAccount('DELINQUENT', '1-30');
    await feedAccount('RESTRUCTURED', 'Current');
    await feedAccount('WRITTEN_OFF', '90+');
    await feedAccount('RESTRUCTURED', '90+');
    const p = (await get('celia', 'portfolio').expect(200)).body;
    const c = (await get('jun', 'collections').expect(200)).body;
    expect(p.total.accounts).toBe(2);
    expect(c.delinquentAccounts).toBe(2);
  });
});

describe('spec reporting: Portfolio quality (LND-RPT-004)', () => {
  it('Scenario "Buckets from the feed": buckets, total and the 90+ balance in centavos', async () => {
    await feedAccount('DELINQUENT', '1-30', 10_000);
    await feedAccount('RESTRUCTURED', '31-60', 20_000);
    await feedAccount('DELINQUENT', '90+', 50_000);
    await feedAccount('WRITTEN_OFF', '90+', 70_000);
    await feedAccount('RESTRUCTURED', 'Current', 74_210);
    const p = (await get('celia', 'portfolio').expect(200)).body;
    expect(p.buckets).toEqual([
      { bucket: '1-30', accounts: 1, outstandingCentavos: 1_000_000 },
      { bucket: '31-60', accounts: 1, outstandingCentavos: 2_000_000 },
      { bucket: '61-90', accounts: 0, outstandingCentavos: 0 },
      { bucket: '90+', accounts: 1, outstandingCentavos: 5_000_000 },
    ]);
    expect(p.total).toEqual({ bucket: 'Total', accounts: 3, outstandingCentavos: 8_000_000 });
    expect(p.dpd90OutstandingCentavos).toBe(5_000_000);
    expect(p.feedAsOf).toBeNull(); // no feed run recorded yet
  });
});

describe('spec reporting: Portfolio metrics without data (LND-RPT-004)', () => {
  it('Scenario "Metric without data": rollRates is not available, naming the missing monthly delinquency history', async () => {
    const p = (await get('celia', 'portfolio').expect(200)).body;
    expect(p.rollRates.available).toBe(false);
    expect(p.rollRates.reason).toMatch(/month-end delinquency history/);
    expect(p.vintageCurves.available).toBe(false);
    expect(p.nplRatio.available).toBe(false);
  });
});

describe('spec reporting: Collections performance (LND-RPT-005)', () => {
  it('Scenario "Contact rate": reached 1 of 4 delinquent accounts gives 250', async () => {
    const a = await feedAccount('DELINQUENT', '1-30');
    const b = await feedAccount('DELINQUENT', '31-60');
    await feedAccount('RESTRUCTURED', '61-90');
    await feedAccount('DELINQUENT', '90+');
    await reachedCall(a.id);
    await reachedCall(b.id, 'NO_ANSWER');
    const c = (await get('jun', 'collections').expect(200)).body;
    expect(c).toMatchObject({ delinquentAccounts: 4, contactedAccounts: 1, contactRate: 250 });
    expect(c.promiseKeptRate.available).toBe(false);
    expect(c.cureRate.available).toBe(false);
  });

  it('Scenario "Recovery rate": PHP 100,000 written off and PHP 25,000 recovered gives 250', async () => {
    const acc = await feedAccount('WRITTEN_OFF', '90+', 100_000);
    const jun = await userId('jun');
    const wo = await h.ds.getRepository(WriteOff).save({
      accountId: acc.id, status: 'WRITTEN_OFF', amountCentavos: pesos(100_000), daysPastDue: 120, justification: 'No contact for 120 days',
      recommendedById: jun, recommendedByName: 'Jun Ramos', recommendedAt: new Date(), writtenOffAt: new Date(),
    });
    await h.ds.getRepository(Recovery).save({
      writeOffId: wo.id, accountId: acc.id, amountCentavos: pesos(25_000), idempotencyKey: null, receivedOn: '2026-11-30', note: null, recordedById: jun, recordedByName: 'Jun Ramos',
    });
    const c = (await get('jun', 'collections').expect(200)).body;
    expect(c).toMatchObject({ writtenOffCentavos: 10_000_000, recoveredCentavos: 2_500_000, recoveryRate: 250 });
  });
});
