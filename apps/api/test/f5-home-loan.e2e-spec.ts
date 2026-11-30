import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { pesos } from '@whitebank/shared';
import { ALL_CONSENTS, Harness, key, Who } from './helpers';

// Spec home-loan-committee (F5), and the F5 scenarios of referral-approval and loan-booking (restore-full-scope groups 15 to 17).
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const CONDO = {
  type: 'Real estate - condominium unit', description: 'Unit 18B, Aster Residences, Quezon City', titleNo: 'TCT No. 004-2019-018842',
  ownerName: 'Carlo Mendoza', developerAccount: 'Aster Residences Development Corp. (escrow, simulated)',
};
const codes = (b: { latestDecision: { result: { reasons: { code: string }[] } } }) => b.latestDecision.result.reasons.map((r) => r.code);
const actions = (b: { activities: { action: string }[] }) => b.activities.map((a) => a.action);
const get = async (id: string, who: Who = 'paolo') => (await h.as(who, 'get', `/applications/${id}`)).body;
const vote = (who: Who, id: string, body: object) => h.as(who, 'post', `/applications/${id}/committee/votes`, body);

/** PRD F5: Carlo Mendoza applies for PHP 4,500,000 over 180 months, captured by Paolo Tan. */
async function carlo() {
  const hl = await h.productIdFor('HL');
  const r = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-017'), productId: hl, requestedAmountCentavos: pesos(4_500_000), requestedTenorMonths: 180, purpose: 'Home purchase', ...ALL_CONSENTS });
  expect(r.status).toBe(201);
  const sub = await h.as('paolo', 'post', `/applications/${r.body.id}/submit`);
  expect(sub.status).toBe(200);
  return { id: r.body.id as string, detail: sub.body };
}

async function appraised() {
  const { id } = await carlo();
  await h.as('paolo', 'post', `/applications/${id}/collateral`, CONDO).expect(201);
  await h.as('paolo', 'post', `/applications/${id}/collateral/appraisal`).expect(200);
  return id;
}

/** Carlo's case RECOMMENDED as a PHP 4,400,000 counter-offer (within the 80% LTV). */
async function recommended() {
  const id = await appraised();
  const r = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'COUNTER_OFFER', amountCentavos: pesos(4_400_000), tenorMonths: 180, overrideReasonCode: 'OVR_RISK_CONCERN', note: 'LTV above 80% at the requested amount' });
  expect(r.status).toBe(200);
  expect(r.body.application.status).toBe('RECOMMENDED');
  return id;
}

/** Approved by three committee votes, with one condition. */
async function approved() {
  const id = await recommended();
  await vote('rina', id, { vote: 'APPROVE_WITH_CONDITIONS', conditions: 'Submit updated title' }).expect(201);
  await vote('ben', id, { vote: 'APPROVE' }).expect(201);
  const last = await vote('miguel', id, { vote: 'APPROVE' }).expect(201);
  expect(last.body.application.status).toBe('APPROVED');
  return id;
}

/** Approved and signed by the borrower: READY_FOR_BOOKING. */
async function ready() {
  const id = await approved();
  await h.as('paolo', 'post', `/applications/${id}/acceptance`).expect(200);
  return id;
}

/** Lien, both insurances and the conditions recorded by Marco, then the booking prepared by Marco. */
async function prepared() {
  const id = await ready();
  await h.as('marco', 'post', `/applications/${id}/collateral/lien`, { lienRef: 'RD-QC-2026-55120' }).expect(200);
  await h.as('marco', 'post', `/applications/${id}/collateral/insurance`, { kind: 'FIRE' }).expect(200);
  await h.as('marco', 'post', `/applications/${id}/collateral/insurance`, { kind: 'MRI' }).expect(200);
  await h.as('marco', 'post', `/applications/${id}/committee/conditions-met`, { note: 'Updated title received and filed' }).expect(200);
  await h.as('marco', 'post', `/applications/${id}/booking/prepare`).expect(200);
  return id;
}

describe('home-loan-committee: home loan product and referral', () => {
  it(`spec home-loan-committee "Carlo's home loan refers (F5)": REFERRED, grade B, RF_ABOVE_AUTO_LIMIT and RF_SECURED_COMMITTEE`, async () => {
    const { detail } = await carlo();
    expect(detail.application.status).toBe('REFERRED');
    expect(detail.latestDecision).toMatchObject({ grade: 'B', score: 701, ruleSetVersion: 'HL-RS-1' });
    expect(codes(detail)).toEqual(['RF_ABOVE_AUTO_LIMIT', 'RF_SECURED_COMMITTEE']);
    // The amortizing pricing is in the stored inputs (replay uses it) and there is no add-on rate.
    expect(detail.latestDecision.inputs.product).toMatchObject({ secured: true, pricing: { method: 'AMORTIZING', annualRateBp: 800 } });
    expect(detail.latestDecision.result.rateBpMonthly).toBeNull();
    const replay = await h.as('paolo', 'get', `/decisions/${detail.latestDecision.id}/replay`);
    expect(replay.body.matches).toBe(true);
  });

  it('spec home-loan-committee "Home loan amount outside limits": 400 with a field error on the amount', async () => {
    const hl = await h.productIdFor('HL');
    const before = await h.count('applications');
    const r = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-017'), productId: hl, requestedAmountCentavos: pesos(500_000), requestedTenorMonths: 180 });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION_FAILED');
    expect(r.body.errors.map((e: { field: string }) => e.field)).toEqual(['requestedAmountCentavos']);
    expect(await h.count('applications')).toBe(before);
  });
});

describe('home-loan-committee: collateral, appraisal and LTV', () => {
  it('spec home-loan-committee "Appraisal stores the LTV": PHP 5,600,000 and APPRAISAL_RECEIVED with LTV 80.4%', async () => {
    const { id } = await carlo();
    const reg = await h.as('paolo', 'post', `/applications/${id}/collateral`, CONDO);
    expect(reg.status).toBe(201);
    expect(reg.body.collateral).toMatchObject({ titleNo: CONDO.titleNo, lienStatus: 'PENDING', appraisedValueCentavos: null });
    expect(reg.body.activities.find((a: { action: string }) => a.action === 'COLLATERAL_REGISTERED')).toMatchObject({ actorName: 'Paolo Tan' });
    const appr = await h.as('paolo', 'post', `/applications/${id}/collateral/appraisal`);
    expect(appr.status).toBe(200);
    expect(appr.body.collateral).toMatchObject({ appraisedValueCentavos: pesos(5_600_000), ltvPermille: 804, ltvLimitPct: 80 });
    const row = appr.body.activities.find((a: { action: string }) => a.action === 'APPRAISAL_RECEIVED');
    expect(row).toMatchObject({ actorName: 'Paolo Tan', actorRole: 'LOAN_OFFICER' });
    expect(row.details).toMatchObject({ valueCentavos: pesos(5_600_000), ltvPct: 80.4, limitPct: 80, aboveLimit: true });
  });

  it('spec home-loan-committee "Appraisal outage": 503 and the collateral has no value', async () => {
    const { id } = await carlo();
    await h.as('paolo', 'post', `/applications/${id}/collateral`, CONDO).expect(201);
    await h.simulate('appraisal', 'outage');
    const r = await h.as('paolo', 'post', `/applications/${id}/collateral/appraisal`);
    expect(r.status).toBe(503);
    const d = await get(id);
    expect(d.collateral).toMatchObject({ appraisedValueCentavos: null, ltvPermille: null });
    expect(actions(d)).not.toContain('APPRAISAL_RECEIVED');
    await h.simulate('appraisal', 'normal');
  });

  it('spec home-loan-committee "Wrong role registers collateral": Rina Aquino gets 403', async () => {
    const { id } = await carlo();
    const r = await h.as('rina', 'post', `/applications/${id}/collateral`, CONDO);
    expect(r.status).toBe(403);
    expect(await h.count('collaterals')).toBe(0);
  });

  it('spec home-loan-committee "Collateral on a personal loan": 409 NOT_SECURED on Joel Reyes\' referred case', async () => {
    const { id, detail } = await h.submitted('CUST-002', 200_000, 36);
    expect(detail.application.status).toBe('REFERRED');
    const r = await h.as('paolo', 'post', `/applications/${id}/collateral`, CONDO);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('NOT_SECURED');
    expect(await h.count('collaterals')).toBe(0);
  });
});

describe('home-loan-committee: recommendation within the LTV limit', () => {
  it('spec home-loan-committee "Recommend before appraisal": 409 COLLATERAL_REQUIRED', async () => {
    const { id } = await carlo();
    await h.as('paolo', 'post', `/applications/${id}/collateral`, CONDO).expect(201);
    const r = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('COLLATERAL_REQUIRED');
    expect((await get(id)).application.status).toBe('REFERRED');
  });

  it('spec home-loan-committee "LTV above the limit": 400 LTV_ABOVE_LIMIT with LTV 80.4%, limit 80% and maximum PHP 4,400,000', async () => {
    const id = await appraised();
    const r = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' });
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ code: 'LTV_ABOVE_LIMIT', ltvPct: 80.4, limitPct: 80, maxAmountCentavos: pesos(4_400_000) });
    expect((await get(id)).application.status).toBe('REFERRED');
  });

  it('spec home-loan-committee "Counter-offer within the limit": RECOMMENDED at PHP 4,400,000', async () => {
    const id = await recommended();
    const d = await get(id);
    expect(d.recommendations.at(-1)).toMatchObject({ action: 'COUNTER_OFFER', amountCentavos: pesos(4_400_000), tenorMonths: 180, overrideReasonCode: 'OVR_RISK_CONCERN' });
  });
});

describe('home-loan-committee: credit committee decides secured loans', () => {
  it('spec home-loan-committee "Committee approves with conditions": APPROVED at PHP 4,400,000 with the condition and minutes stored', async () => {
    const id = await recommended();
    const v1 = await vote('rina', id, { vote: 'APPROVE_WITH_CONDITIONS', conditions: 'Submit updated title' });
    expect(v1.status).toBe(201);
    expect(v1.body.application.status).toBe('RECOMMENDED');
    const v2 = await vote('ben', id, { vote: 'APPROVE' });
    expect(v2.body.application.status).toBe('RECOMMENDED');
    const v3 = await vote('miguel', id, { vote: 'APPROVE' });
    expect(v3.status).toBe(201);
    const d = v3.body;
    expect(d.application).toMatchObject({ status: 'APPROVED', approvedAmountCentavos: pesos(4_400_000), approvedTenorMonths: 180, approvedAnnualRateBp: 800, approvedRateBpMonthly: null });
    expect(d.application.committeeResolution).toMatchObject({ outcome: 'APPROVED', approve: 3, decline: 0, quorum: 3, conditions: ['Submit updated title'] });
    expect(d.documents.map((x: { kind: string }) => x.kind)).toContain('COMMITTEE_MINUTES');
    expect(actions(d).filter((a: string) => a === 'COMMITTEE_VOTE')).toHaveLength(3);
    expect(d.activities.find((a: { action: string }) => a.action === 'COMMITTEE_APPROVED')).toMatchObject({ fromStatus: 'RECOMMENDED', toStatus: 'APPROVED', actorName: 'Miguel Torres' });
    expect(d.committee.votes.map((v: { approverName: string }) => v.approverName)).toEqual(['Rina Aquino', 'Ben Castro', 'Miguel Torres']);
    // Found in the video dry run: the decided case keeps its recommendation, so the decision mix counts its override.
    const [rec] = await h.ds.query(`SELECT active, is_override AS "isOverride" FROM recommendations WHERE application_id = $1`, [id]);
    expect(rec).toMatchObject({ active: true, isOverride: true });
  });

  it('spec home-loan-committee "Committee declines": DECLINED and BORROWER_NOTIFIED is logged', async () => {
    const id = await recommended();
    await vote('rina', id, { vote: 'DECLINE' }).expect(201);
    await vote('ben', id, { vote: 'DECLINE' }).expect(201);
    const last = await vote('miguel', id, { vote: 'APPROVE' });
    expect(last.status).toBe(201);
    expect(last.body.application.status).toBe('DECLINED');
    expect(last.body.application.committeeResolution).toMatchObject({ outcome: 'DECLINED', approve: 1, decline: 2 });
    expect(actions(last.body)).toEqual(expect.arrayContaining(['COMMITTEE_DECLINED', 'BORROWER_NOTIFIED']));
    const notice = last.body.activities.find((a: { action: string }) => a.action === 'BORROWER_NOTIFIED');
    expect(String(notice.details.message)).not.toMatch(/vote|score|RF_|KO_/i);    // Code review #6: the decline branch also keeps the recommendation active, so the decision mix counts it.
    const [rec] = await h.ds.query(`SELECT active FROM recommendations WHERE application_id = $1`, [id]);
    expect(rec).toMatchObject({ active: true });
  });

  it('spec home-loan-committee "Approver below the amount votes": Miguel Torres (limit PHP 150,000) votes and it counts', async () => {
    const id = await recommended();
    const r = await vote('miguel', id, { vote: 'APPROVE' });
    expect(r.status).toBe(201);
    expect(r.body.committee.votes).toEqual([expect.objectContaining({ approverName: 'Miguel Torres', vote: 'APPROVE' })]);
    expect(await h.count('committee_votes', 'application_id = $1', [id])).toBe(1);
  });
});

describe('home-loan-committee: committee vote errors', () => {
  it('spec home-loan-committee "Single approval refused": 409 COMMITTEE_REQUIRED', async () => {
    const id = await recommended();
    const r = await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'APPROVE' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('COMMITTEE_REQUIRED');
  });

  it('spec home-loan-committee "Vote twice": 409 ALREADY_VOTED', async () => {
    const id = await recommended();
    await vote('rina', id, { vote: 'APPROVE' }).expect(201);
    const r = await vote('rina', id, { vote: 'DECLINE' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('ALREADY_VOTED');
    expect(await h.count('committee_votes', 'application_id = $1', [id])).toBe(1);
  });

  it('spec home-loan-committee "Conditions too short": 400 and no vote', async () => {
    const id = await recommended();
    const r = await vote('ben', id, { vote: 'APPROVE_WITH_CONDITIONS', conditions: 'ok' });
    expect(r.status).toBe(400);
    expect(await h.count('committee_votes', 'application_id = $1', [id])).toBe(0);
  });

  it('spec home-loan-committee "Loan officer votes": Paolo Tan gets 403', async () => {
    const id = await recommended();
    const r = await vote('paolo', id, { vote: 'APPROVE' });
    expect(r.status).toBe(403);
    expect(await h.count('committee_votes', 'application_id = $1', [id])).toBe(0);
  });

  it('spec home-loan-committee "Vote after the decision": another approver gets 409', async () => {
    const id = await approved();
    // A fourth approver (synthetic, test only) who has not voted yet.
    const [u] = await h.ds.query(`INSERT INTO users (email, name, role, authority_limit_centavos, password_hash) VALUES ('test.approver4@whitebank.test', 'Test Approver Four', 'APPROVER', 100000000, 'x') RETURNING id`);
    const token = await h.app.get(JwtService).signAsync({ sub: u.id });
    const r = await request(h.app.getHttpServer()).post(`/api/applications/${id}/committee/votes`).set('Authorization', `Bearer ${token}`).send({ vote: 'DECLINE' });
    expect(r.status).toBe(409);
    expect((await get(id)).application.status).toBe('APPROVED');
    expect(await h.count('committee_votes', 'application_id = $1', [id])).toBe(3);
  });
});

describe('referral-approval: secured cases (F5)', () => {
  it('spec referral-approval "Secured case without appraisal": 409 COLLATERAL_REQUIRED', async () => {
    const { id } = await carlo();
    const r = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('COLLATERAL_REQUIRED');
  });

  it('spec referral-approval "Single approval of a home loan": 409 COMMITTEE_REQUIRED and the case stays RECOMMENDED', async () => {
    const id = await recommended();
    const r = await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'APPROVE' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('COMMITTEE_REQUIRED');
    expect((await get(id)).application.status).toBe('RECOMMENDED');
    expect(await h.count('approvals', 'application_id = $1', [id])).toBe(0);
  });

  it('spec referral-approval "Single decline of a home loan": 409 COMMITTEE_REQUIRED', async () => {
    const id = await recommended();
    const r = await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'DECLINE', note: 'Declining as a single approver' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('COMMITTEE_REQUIRED');
    expect((await get(id)).application.status).toBe('RECOMMENDED');
  });
});

describe('loan-booking: secured loans need lien, insurance and conditions (F5)', () => {
  it('code review fix: the signed home loan agreement states 8.00% a year (amortizing), not a monthly add-on rate', async () => {
    const id = await ready();
    const d = await get(id, 'marco');
    const agreement = d.documents.find((x: { kind: string }) => x.kind === 'LOAN_AGREEMENT');
    const doc = await h.as('marco', 'get', `/applications/${id}/documents/${agreement.id}`).expect(200);
    expect(doc.body.content).toContain('over 180 months at 8.00% a year (amortizing)');
    expect(doc.body.content).not.toContain('add-on');
  });

  it('spec loan-booking "Prepare before the lien": 409 PRE_BOOKING_CHECK_FAILED with LIEN, INSURANCE and CONDITIONS', async () => {
    const id = await ready();
    const r = await h.as('marco', 'post', `/applications/${id}/booking/prepare`);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('PRE_BOOKING_CHECK_FAILED');
    expect(r.body.failed.map((f: { id: string }) => f.id)).toEqual(['LIEN', 'INSURANCE', 'CONDITIONS']);
    expect((await get(id, 'marco')).application.status).toBe('READY_FOR_BOOKING');
  });

  it('spec loan-booking "Approver records a lien": Rina Aquino gets 403', async () => {
    const id = await approved();
    const r = await h.as('rina', 'post', `/applications/${id}/collateral/lien`, { lienRef: 'RD-QC-2026-55120' });
    expect(r.status).toBe(403);
    expect((await get(id, 'marco')).collateral.lienStatus).toBe('PENDING');
  });

  it('spec loan-booking "Conditions note of spaces": 400', async () => {
    const id = await approved();
    await h.as('marco', 'post', `/applications/${id}/collateral/lien`, { lienRef: 'RD-QC-2026-55120' }).expect(200);
    await h.as('marco', 'post', `/applications/${id}/collateral/insurance`, { kind: 'FIRE' }).expect(200);
    await h.as('marco', 'post', `/applications/${id}/collateral/insurance`, { kind: 'MRI' }).expect(200);
    const r = await h.as('marco', 'post', `/applications/${id}/committee/conditions-met`, { note: '     ' });
    expect(r.status).toBe(400);
    expect((await get(id, 'marco')).application.committeeResolution.conditionsMetAt).toBeNull();
  });

  it('spec loan-booking "Second lien": 409 INVALID_STATE', async () => {
    const id = await approved();
    await h.as('marco', 'post', `/applications/${id}/collateral/lien`, { lienRef: 'RD-QC-2026-55120' }).expect(200);
    const r = await h.as('marco', 'post', `/applications/${id}/collateral/lien`, { lienRef: 'RD-QC-2026-99999' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('INVALID_STATE');
    const d = await get(id, 'marco');
    expect(d.collateral.lienRef).toBe('RD-QC-2026-55120');
    expect(actions(d).filter((a: string) => a === 'LIEN_REGISTERED')).toHaveLength(1);
  });
});

describe('loan-booking: amortizing schedule for secured loans (F5)', () => {
  it(`spec loan-booking "Carlo's booking": annual rate 800, no monthly rate, 180 rows that reconcile, paid to the developer account`, async () => {
    const id = await prepared();
    const r = await h.as('ella', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': key('f5-book') });
    expect(r.status).toBe(200);
    const d = await get(id, 'marco');
    expect(d.application.status).toBe('DISBURSED');
    expect(d.loanAccount).toMatchObject({ principalCentavos: pesos(4_400_000), rateBpAnnual: 800, rateBpMonthly: null, tenorMonths: 180 });
    expect(d.schedule).toHaveLength(180);
    expect(d.scheduleTotals.principalCentavos).toBe(pesos(4_400_000));
    expect(d.scheduleTotals.interestCentavos).toBe(d.loanAccount.totalInterestCentavos);
    expect(d.scheduleTotals.totalCentavos).toBe(pesos(4_400_000) + d.loanAccount.totalInterestCentavos);
    expect(d.schedule[0].interestCentavos).toBe(pesos(29_333) + 33); // 4,400,000 x 8% / 12 = 29,333.33
    expect(d.disbursement).toMatchObject({ amountCentavos: pesos(4_400_000), destination: CONDO.developerAccount });
  });

  it('spec loan-booking "Confirm sent twice": one loan account and one disbursement', async () => {
    const id = await prepared();
    const k = key('f5-twice');
    const first = await h.as('ella', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': k });
    expect(first.status).toBe(200);
    const again = await h.as('ella', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': k });
    expect(again.status).toBe(200);
    expect(again.body.replayed).toBe(true);
    expect(again.body.loanAccount.coreReference).toBe(first.body.loanAccount.coreReference);
    expect(await h.count('loan_accounts', 'application_id = $1', [id])).toBe(1);
    expect(await h.count('disbursements d JOIN loan_accounts l ON l.id = d.loan_account_id', 'l.application_id = $1', [id])).toBe(1);
  });
});

// Existing referral-approval and loan-booking scenarios (tasks 16.1-16.3, 16.5-16.7, 17.1-17.3), named after their
// Scenario here so the F5 changes to recommend, approve and prepare are proven not to change the personal loan path.
describe('referral-approval: personal loan path unchanged by F5', () => {
  it('spec referral-approval "Counter-offer outside product limits": 400 VALIDATION_FAILED on amountCentavos', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    const r = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'COUNTER_OFFER', amountCentavos: pesos(10_000), tenorMonths: 36, overrideReasonCode: 'OVR_RISK_CONCERN', note: 'Lower amount for a thin file' });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION_FAILED');
    expect(r.body.errors.map((e: { field: string }) => e.field)).toContain('amountCentavos');
  });

  it('spec referral-approval "APPROVE with changed terms": 400 VALIDATION_FAILED', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    const r = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE', amountCentavos: pesos(150_000) });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION_FAILED');
  });

  it('spec referral-approval "Wrong role recommends": loan ops and an approver get 403', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    for (const who of ['marco', 'rina'] as const) {
      expect((await h.as(who, 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' })).status).toBe(403);
    }
    expect((await get(id)).application.status).toBe('REFERRED');
  });

  it('spec referral-approval "Approver above limit, then escalation": Miguel is blocked and logged, Rina approves PHP 400,000', async () => {
    const { id, detail } = await h.submitted('CUST-003', 400_000, 36);
    expect(detail.application.status).toBe('REFERRED');
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' }).expect(200);
    const blocked = await h.as('miguel', 'post', `/applications/${id}/approval`, { action: 'APPROVE' });
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('AUTHORITY_LIMIT_EXCEEDED');
    const mid = await get(id);
    expect(mid.application.status).toBe('RECOMMENDED');
    expect(actions(mid)).toContain('APPROVAL_BLOCKED_AUTHORITY');
    const ok = await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'APPROVE' });
    expect(ok.status).toBe(200);
    expect(ok.body.application).toMatchObject({ status: 'APPROVED', approvedAmountCentavos: pesos(400_000) });
  });

  it('spec referral-approval "Approving a recommended decline": 409 RECOMMENDATION_IS_DECLINE', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'DECLINE', overrideReasonCode: 'OVR_RISK_CONCERN', note: 'Thin file and grey score' }).expect(200);
    const r = await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'APPROVE' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('RECOMMENDATION_IS_DECLINE');
  });

  it('spec referral-approval "Wrong role approves": a loan officer gets 403', async () => {
    const { id } = await h.submitted('CUST-003', 400_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' }).expect(200);
    expect((await h.as('paolo', 'post', `/applications/${id}/approval`, { action: 'APPROVE' })).status).toBe(403);
    expect((await get(id)).application.status).toBe('RECOMMENDED');
  });
});

describe('loan-booking: maker prepares after the pre-booking checklist (personal loan unchanged by F5)', () => {
  it('spec loan-booking "Prepare a ready case": BOOKING_PENDING_CHECK and BOOKING_PREPARED with the booking key and approved terms', async () => {
    const id = await h.readyForBooking();
    const r = await h.as('marco', 'post', `/applications/${id}/booking/prepare`);
    expect(r.status).toBe(200);
    expect(r.body.application.status).toBe('BOOKING_PENDING_CHECK');
    const row = r.body.activities.find((a: { action: string }) => a.action === 'BOOKING_PREPARED');
    expect(row.details).toMatchObject({ bookingKey: `BK-${r.body.application.ref}`, principalCentavos: pesos(150_000), tenorMonths: 24, rateBpMonthly: 120 });
  });

  it('spec loan-booking "Another loan ops user prepares": Ella prepares and the case is BOOKING_PENDING_CHECK', async () => {
    const id = await h.readyForBooking();
    const r = await h.as('ella', 'post', `/applications/${id}/booking/prepare`);
    expect(r.status).toBe(200);
    expect(r.body.application.status).toBe('BOOKING_PENDING_CHECK');
  });

  it('spec loan-booking "Wrong role prepares": an approver gets 403', async () => {
    const id = await h.readyForBooking();
    expect((await h.as('rina', 'post', `/applications/${id}/booking/prepare`)).status).toBe(403);
    expect((await get(id, 'marco')).application.status).toBe('READY_FOR_BOOKING');
  });
});
