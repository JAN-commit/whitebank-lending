import { Harness, Who } from './helpers';

/**
 * Spec rule-governance (PRD F8) and the credit-decision scenarios on routing, published rule sets and replay.
 * Celia Ortiz is credit risk, Leo Santiago the tenant admin, Diane Yu compliance.
 */
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const NOTE = 'Tighten the debt-to-income referral after the Q3 review';
type Act = { action: string; actorRole: string; details: Record<string, unknown> };

const draft = (changes: Record<string, number>, who: Who = 'celia') => h.as(who, 'post', '/governance/rule-sets', { changes, changeNote: NOTE });
const submit = (v: string, who: Who = 'celia') => h.as(who, 'post', `/governance/rule-sets/${v}/submit`);
const review = (v: string, decision: 'APPROVE' | 'REJECT', who: Who = 'leo', note = 'Harness reviewed, fine') => h.as(who, 'post', `/governance/rule-sets/${v}/review`, { decision, note });
const overview = async () => (await h.as('leo', 'get', '/governance').expect(200)).body;
const automation = (body: object, who: Who = 'leo') => h.as(who, 'put', '/governance/automation', body);
/** Manila date `years` years ago, so the applicant has exactly that age on the submission date. */
const bornYearsAgo = (years: number) => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
  return `${Number(today.slice(0, 4)) - years}${today.slice(4)}`;
};

describe('Draft a rule set', () => {
  it('Celia drafts a change', async () => {
    const r = await draft({ dtiReferPct: 35 });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ version: 'PL-RS-3', status: 'DRAFT', baseVersion: 'PL-RS-2', changeNote: NOTE });
    expect(r.body.config.referral.dtiReferPct).toBe(35);
    expect(r.body.config.version).toBe('PL-RS-3');
    const ov = await overview();
    expect(ov.product.activeRuleSetVersion).toBe('PL-RS-2');
    expect(ov.activity[0]).toMatchObject({ action: 'RULE_SET_DRAFTED', target: 'PL-RS-3', actorName: 'Celia Ortiz', actorRole: 'CREDIT_RISK', createdAt: expect.any(String) });
  });

  it('Incoherent parameters', async () => {
    const r = await draft({ dtiReferPct: 55, maxDtiPct: 50 });
    expect(r.status).toBe(400);
    expect(r.body.errors.map((e: { field: string }) => e.field)).toEqual(['dtiReferPct']);
    expect(await h.count('rule_sets', `status = 'DRAFT'`)).toBe(0);
  });

  it('Someone else edits the draft', async () => {
    await draft({ dtiReferPct: 35 }).expect(201);
    const r = await h.as('leo', 'put', '/governance/rule-sets/PL-RS-3', { changes: { dtiReferPct: 30 } });
    expect(r.status).toBe(403);
    // The author still edits it.
    const own = await h.as('celia', 'put', '/governance/rule-sets/PL-RS-3', { changes: { dtiReferPct: 30 } });
    expect(own.status).toBe(200);
    expect(own.body.config.referral.dtiReferPct).toBe(30);
  });

  it('Wrong role drafts', async () => {
    for (const who of ['paolo', 'rina', 'marco', 'diane'] as Who[]) expect((await draft({ dtiReferPct: 35 }, who)).status).toBe(403);
    expect(await h.count('rule_sets', `status = 'DRAFT'`)).toBe(0);
  });
});

describe('Rule set parameters are coherent', () => {
  it('Age range out of bounds', async () => {
    const r = await draft({ maxAge: 90 });
    expect(r.status).toBe(400);
    expect(r.body.errors.map((e: { field: string }) => e.field)).toEqual(['maxAge']);
  });
});

describe('Harness on past cases', () => {
  it('Harness shows the effect', async () => {
    await h.submitted('CUST-010', 90_000, 18); // Bea 721 B: approved under PL-RS-2
    await h.submitted('CUST-001', 150_000, 24); // Maria 742 A: approved
    await h.submitted('CUST-002', 200_000, 36); // Joel: referred
    await draft({ approveMin: 730 }).expect(201);
    const statusesBefore = await h.ds.query(`SELECT id, status FROM applications ORDER BY id`);
    const activitiesBefore = await h.count('case_activities');
    const r = await h.as('celia', 'post', '/governance/rule-sets/PL-RS-3/harness');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ candidateVersion: 'PL-RS-3', total: 3, changed: 1, before: { APPROVE: 2, REFER: 1 }, after: { APPROVE: 1, REFER: 2 } });
    expect(r.body.rows).toHaveLength(3);
    // Changed rows first; credit risk cannot open cases, so names are initials.
    expect(r.body.rows[0]).toMatchObject({ applicantName: 'B. R.', beforeVersion: 'PL-RS-2', beforeOutcome: 'APPROVE', afterOutcome: 'REFER' });
    expect(await h.ds.query(`SELECT id, status FROM applications ORDER BY id`)).toEqual(statusesBefore);
    expect(await h.count('case_activities')).toBe(activitiesBefore);
    // Compliance sees names.
    const asDiane = await h.as('diane', 'post', '/governance/rule-sets/PL-RS-3/harness');
    expect(asDiane.status).toBe(200);
    expect(asDiane.body.rows[0].applicantName).toBe('Bea Ramirez');
    expect((await h.as('leo', 'post', '/governance/rule-sets/PL-RS-3/harness')).status).toBe(200);
  });

  it('Harness by a loan officer', async () => {
    await draft({ approveMin: 730 }).expect(201);
    expect((await h.as('paolo', 'post', '/governance/rule-sets/PL-RS-3/harness')).status).toBe(403);
  });

  it('Harness on an unknown or non-personal-loan version', async () => {
    expect((await h.as('celia', 'post', '/governance/rule-sets/HL-RS-1/harness')).status).toBe(400);
    expect((await h.as('celia', 'post', '/governance/rule-sets/PL-RS-99/harness')).status).toBe(404);
  });
});

describe('Four-eyes publish', () => {
  it('Leo publishes Celia\'s draft (F8)', async () => {
    await h.simulate('credit_bureau', 'outage');
    const before = await h.submitted('CUST-010', 90_000, 18); // Bea: pending manual review, pinned to PL-RS-2
    await h.simulate('credit_bureau', 'normal');
    expect(before.detail.application.status).toBe('PENDING_MANUAL_REVIEW');
    expect(before.detail.application.ruleSetVersion).toBe('PL-RS-2');

    await draft({ approveMin: 730 }).expect(201);
    expect((await submit('PL-RS-3')).body.status).toBe('IN_REVIEW');
    const pub = await review('PL-RS-3', 'APPROVE');
    expect(pub.status).toBe(200);
    expect(pub.body).toMatchObject({ version: 'PL-RS-3', status: 'PUBLISHED' });

    const ov = await overview();
    expect(ov.product.activeRuleSetVersion).toBe('PL-RS-3');
    expect(ov.activity.map((a: Act) => a.action)).toEqual(['RULE_SET_PUBLISHED', 'RULE_SET_SUBMITTED', 'RULE_SET_DRAFTED']);
    expect(ov.activity[0]).toMatchObject({ actorName: 'Leo Santiago', actorRole: 'TENANT_ADMIN' });

    // A new submission pins PL-RS-3: Rafael (712, B at PHP 150,000; approved under PL-RS-2) now refers on the stricter band.
    const rafael = await h.submitted('CUST-003', 150_000, 24);
    expect(rafael.detail.application.ruleSetVersion).toBe('PL-RS-3');
    expect(rafael.detail.latestDecision.ruleSetVersion).toBe('PL-RS-3');
    expect(rafael.detail.application.status).toBe('REFERRED');
    // The case submitted before keeps PL-RS-2: Bea (721) still auto-approves on retry.
    const retried = (await h.as('paolo', 'post', `/applications/${before.id}/retry-decision`).expect(200)).body;
    expect(retried.latestDecision.ruleSetVersion).toBe('PL-RS-2');
    expect(retried.application.status).toBe('APPROVED');
  });

  it('Author approves her own draft', async () => {
    await draft({ approveMin: 730 }).expect(201);
    await submit('PL-RS-3').expect(200);
    const r = await review('PL-RS-3', 'APPROVE', 'celia');
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('MAKER_CHECKER');
    expect((await overview()).product.activeRuleSetVersion).toBe('PL-RS-2');
  });

  it('Review before submit', async () => {
    await draft({ approveMin: 730 }).expect(201);
    const r = await review('PL-RS-3', 'APPROVE');
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('INVALID_STATE');
  });

  it('Stale base', async () => {
    await draft({ approveMin: 730 }).expect(201);
    await draft({ dtiReferPct: 35 }).expect(201);
    await submit('PL-RS-3').expect(200);
    await submit('PL-RS-4').expect(200);
    await review('PL-RS-3', 'APPROVE').expect(200);
    const r = await review('PL-RS-4', 'APPROVE');
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('STALE_RULE_SET_BASE');
    expect((await overview()).product.activeRuleSetVersion).toBe('PL-RS-3');
  });

  it('Review note too short', async () => {
    await draft({ approveMin: 730 }).expect(201);
    await submit('PL-RS-3').expect(200);
    const r = await review('PL-RS-3', 'REJECT', 'leo', 'no');
    expect(r.status).toBe(400);
    expect(r.body.errors.map((e: { field: string }) => e.field)).toContain('note');
    // A proper rejection keeps PL-RS-2 active.
    expect((await review('PL-RS-3', 'REJECT', 'leo', 'No evidence for this change')).body.status).toBe('REJECTED');
    expect((await overview()).product.activeRuleSetVersion).toBe('PL-RS-2');
  });
});

describe('Automation mode and kill switch', () => {
  it('Kill switch on', async () => {
    await automation({ killSwitch: true, reason: 'Incident: bureau data quality' }).expect(200);
    const maria = await h.submitted('CUST-001', 150_000, 24);
    expect(maria.detail.application.status).toBe('REFERRED');
    expect(maria.detail.latestDecision.outcome).toBe('APPROVE');
    expect(maria.detail.latestDecision.routing).toEqual({
      mode: 'LIVE', killSwitch: true, status: 'REFERRED', reason: 'Kill switch on: every case goes to a person (engine recommends approval)',
    });
    const replay = await h.as('paolo', 'get', `/decisions/${maria.detail.latestDecision.id}/replay`).expect(200);
    expect(replay.body.matches).toBe(true);
    const ov = await overview();
    expect(ov.product.killSwitch).toBe(true);
    expect(ov.activity[0]).toMatchObject({ action: 'KILL_SWITCH_ON', target: 'PL', actorRole: 'TENANT_ADMIN', details: { reason: 'Incident: bureau data quality' } });
  });

  it('Knockouts still decline in shadow mode', async () => {
    await automation({ mode: 'SHADOW', reason: 'New scorecard, observe first' }, 'celia').expect(200);
    const ramon = await h.submitted('CUST-004', 50_000, 12);
    expect(ramon.detail.application.status).toBe('DECLINED');
    expect(ramon.detail.latestDecision.result.reasons.map((r: { code: string }) => r.code)).toEqual(['KO_SANCTIONS']);
    expect(ramon.detail.latestDecision.routing).toMatchObject({ mode: 'SHADOW', status: 'DECLINED', reason: null });
    // A clean case in shadow mode goes to a person with the engine view kept.
    const maria = await h.submitted('CUST-001', 150_000, 24);
    expect(maria.detail.application.status).toBe('REFERRED');
    expect(maria.detail.latestDecision.routing.reason).toBe('Automation in shadow mode: engine recommends approval');
  });

  it('Compliance cannot switch automation', async () => {
    const r = await automation({ mode: 'SHADOW', reason: 'Compliance wants to look' }, 'diane');
    expect(r.status).toBe(403);
    for (const who of ['paolo', 'rina', 'marco'] as Who[]) expect((await automation({ killSwitch: true, reason: 'not allowed' }, who)).status).toBe(403);
    const ov = await overview();
    expect(ov.product).toMatchObject({ automationMode: 'LIVE', killSwitch: false });
    expect(ov.activity).toHaveLength(0);
  });

  it('Reason too short or unknown mode', async () => {
    expect((await automation({ mode: 'AUTO', reason: 'A valid reason' })).status).toBe(400);
    expect((await automation({ killSwitch: true, reason: 'x' })).status).toBe(400);
    const ov = await overview();
    expect(ov.product).toMatchObject({ automationMode: 'LIVE', killSwitch: false });
    expect(ov.activity).toHaveLength(0);
  });

  it('turning the kill switch off goes back to automatic decisions, and every change is logged', async () => {
    await automation({ killSwitch: true, reason: 'Incident: bureau data quality' }).expect(200);
    await automation({ killSwitch: false, reason: 'Incident closed' }).expect(200);
    await automation({ mode: 'OFF', reason: 'Quarter-end freeze' }, 'celia').expect(200);
    await automation({ mode: 'LIVE', reason: 'Freeze over' }, 'celia').expect(200);
    expect((await h.submitted('CUST-001', 150_000, 24)).detail.application.status).toBe('APPROVED');
    expect((await overview()).activity.map((a: Act) => a.action)).toEqual(['AUTOMATION_MODE_CHANGED', 'AUTOMATION_MODE_CHANGED', 'KILL_SWITCH_OFF', 'KILL_SWITCH_ON']);
  });
});

describe('credit-decision: knockouts, routing and replay', () => {
  it('Published rule set changes a knockout', async () => {
    await h.ds.query(`UPDATE applicants SET birth_date = $1 WHERE ref = 'CUST-001'`, [bornYearsAgo(67)]);
    const earlier = await h.submitted('CUST-001', 150_000, 24);
    expect(earlier.detail.application.status).toBe('DECLINED');
    expect(earlier.detail.latestDecision.result.reasons.map((r: { code: string }) => r.code)).toEqual(['KO_AGE']);

    await draft({ maxAge: 70 }).expect(201);
    await submit('PL-RS-3').expect(200);
    await review('PL-RS-3', 'APPROVE').expect(200);

    const later = await h.submitted('CUST-001', 150_000, 24);
    expect(later.detail.latestDecision.ruleSetVersion).toBe('PL-RS-3');
    const codes = later.detail.latestDecision.result.reasons.map((r: { code: string }) => r.code);
    expect(codes).not.toContain('KO_AGE');
    expect(codes).not.toContain('KO_DTI');
    // The earlier case still replays under PL-RS-2 with KO_AGE.
    const replay = (await h.as('paolo', 'get', `/decisions/${earlier.detail.latestDecision.id}/replay`).expect(200)).body;
    expect(replay).toMatchObject({ ruleSetVersion: 'PL-RS-2', matches: true });
    expect(replay.recomputed.reasons.map((r: { code: string }) => r.code)).toEqual(['KO_AGE']);
  });

  it('Kill switch decision is logged as a referral', async () => {
    await automation({ killSwitch: true, reason: 'Incident: bureau data quality' }).expect(200);
    const maria = await h.submitted('CUST-001', 150_000, 24);
    const decisions = (maria.detail.activities as (Act & { fromStatus: string; toStatus: string })[]).filter((a) => a.action.startsWith('DECISION_'));
    expect(decisions).toHaveLength(1);
    expect(decisions[0]).toMatchObject({
      action: 'DECISION_REFER', actorRole: 'SYSTEM', fromStatus: 'SUBMITTED', toStatus: 'REFERRED',
      details: { engineRecommendation: 'APPROVE', killSwitch: true, routing: 'Kill switch on: every case goes to a person (engine recommends approval)', decisionRecordId: maria.detail.latestDecision.id },
    });
  });

  it('Clean case with the kill switch on', async () => {
    await automation({ killSwitch: true, reason: 'Incident: bureau data quality' }).expect(200);
    const maria = await h.submitted('CUST-001', 150_000, 24);
    expect(maria.detail.application.status).toBe('REFERRED');
    expect(maria.detail.application.approvedAt).toBeNull();
    expect(maria.detail.latestDecision.routing.reason).toContain('engine recommends approval');
  });

  it('Replay with routing', async () => {
    await automation({ killSwitch: true, reason: 'Incident: bureau data quality' }).expect(200);
    const maria = await h.submitted('CUST-001', 150_000, 24);
    const r = (await h.as('paolo', 'get', `/decisions/${maria.detail.latestDecision.id}/replay`).expect(200)).body;
    expect(r.matches).toBe(true);
    expect(r.storedRouting).toMatchObject({ killSwitch: true, status: 'REFERRED' });
    expect(r.recomputedRouting).toEqual(r.storedRouting);
    // Tampering with the stored routing is detected.
    await h.ds.query(`UPDATE decision_records SET routing = jsonb_set(routing, '{status}', '"APPROVED"') WHERE id = $1`, [maria.detail.latestDecision.id]);
    expect((await h.as('paolo', 'get', `/decisions/${maria.detail.latestDecision.id}/replay`)).body.matches).toBe(false);
  });

  it('Older record still replays', async () => {
    const maria = await h.submitted('CUST-001', 150_000, 24);
    const id = maria.detail.latestDecision.id;
    // Make it look like a record stored by engine-1.1.0: older label, no routing, no engine-1.2.0 input fields.
    await h.ds.query(
      `UPDATE decision_records
          SET engine_version = 'engine-1.1.0', routing = NULL,
              result = jsonb_set(result, '{engineVersion}', '"engine-1.1.0"'),
              inputs = (inputs #- '{applicant,verifiedIncomeSource}') #- '{application,incomeBasis}'
        WHERE id = $1`,
      [id],
    );
    const r = (await h.as('paolo', 'get', `/decisions/${id}/replay`).expect(200)).body;
    expect(r).toMatchObject({ engineVersion: 'engine-1.1.0', matches: true, storedRouting: null });
  });
});
