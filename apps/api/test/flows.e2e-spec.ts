import { pesos } from '@whitebank/shared';
import { Harness, key } from './helpers';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const codes = (d: { latestDecision: { result: { reasons: { code: string }[] } } }) => d.latestDecision.result.reasons.map((r) => r.code).sort();

describe('F1: auto-approved personal loan (Maria Santos, PHP 150,000 / 24 months)', () => {
  it('goes from application to disbursement with consistent records and history', async () => {
    const { id, detail } = await h.submitted('CUST-001', 150_000, 24);
    expect(detail.application.status).toBe('APPROVED');
    expect(detail.latestDecision).toMatchObject({ outcome: 'APPROVE', score: 742, grade: 'A', ruleSetVersion: 'PL-RS-2', engineVersion: 'engine-1.2.0' });
    expect(detail.application).toMatchObject({ approvedAmountCentavos: pesos(150_000), approvedTenorMonths: 24, approvedRateBpMonthly: 120 });

    const replay = await h.as('paolo', 'get', `/decisions/${detail.latestDecision.id}/replay`);
    expect(replay.status).toBe(200);
    expect(replay.body.matches).toBe(true);

    expect((await h.as('paolo', 'post', `/applications/${id}/acceptance`)).body.application.status).toBe('READY_FOR_BOOKING');
    expect((await h.as('marco', 'post', `/applications/${id}/booking/prepare`)).body.application.status).toBe('BOOKING_PENDING_CHECK');

    const booked = await h.as('ella', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': key('f1') });
    expect(booked.status).toBe(200);
    expect(booked.body).toMatchObject({ status: 'DISBURSED', replayed: false, loanAccount: { principalCentavos: pesos(150_000), totalInterestCentavos: pesos(43_200), scheduleRows: 24 } });

    const final = (await h.as('paolo', 'get', `/applications/${id}`)).body;
    expect(final.application.status).toBe('DISBURSED');
    expect(final.schedule).toHaveLength(24);
    expect(final.schedule.every((r: { totalCentavos: number }) => r.totalCentavos === pesos(8_050))).toBe(true);
    expect(final.scheduleTotals).toEqual({ principalCentavos: pesos(150_000), interestCentavos: pesos(43_200), totalCentavos: pesos(193_200) });
    expect(final.disbursement).toMatchObject({ amountCentavos: pesos(150_000) });
    expect(final.booking).toMatchObject({ preparedByName: 'Marco Bautista', checkedByName: 'Ella Reyes', status: 'DISBURSED' });
    expect(final.activities.map((a: { action: string }) => a.action)).toEqual([
      'APPLICATION_CREATED', 'CONSENT_RECORDED', 'APPLICATION_SUBMITTED', 'DECISION_APPROVE', 'BORROWER_ACCEPTED_AND_SIGNED', 'BOOKING_PREPARED', 'LOAN_BOOKED', 'LOAN_DISBURSED',
    ]);
    expect(final.activities.every((a: { actorName: string; createdAt: string }) => a.actorName && a.createdAt)).toBe(true);
  });
});

describe('F2: referred thin-file applicant with counter-offer (Joel Reyes, PHP 200,000 / 36 months)', () => {
  it('refers, requires an override reason, is approved within authority, and books the approved terms', async () => {
    const { id, detail } = await h.submitted('CUST-002', 200_000, 36);
    expect(detail.application.status).toBe('REFERRED');
    expect(codes(detail)).toEqual(['RF_GREY_SCORE', 'RF_THIN_FILE']);
    expect(detail.latestDecision.result.suggestion).toEqual({ action: 'COUNTER_OFFER', amountCentavos: pesos(100_000), tenorMonths: 36 });

    const approveOtherTerms = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE', amountCentavos: pesos(120_000), tenorMonths: 36 });
    expect(approveOtherTerms.status).toBe(400);
    expect(approveOtherTerms.body.errors[0].message).toBe('Different terms need a counter-offer, not an approval');

    const counter = { action: 'COUNTER_OFFER', amountCentavos: pesos(120_000), tenorMonths: 36 };
    const noReason = await h.as('paolo', 'post', `/applications/${id}/recommendation`, counter);
    expect(noReason.status).toBe(400);
    expect(noReason.body.code).toBe('OVERRIDE_REASON_REQUIRED');
    expect((await h.as('paolo', 'get', `/applications/${id}`)).body.application.status).toBe('REFERRED');

    const rec = await h.as('paolo', 'post', `/applications/${id}/recommendation`, {
      ...counter, overrideReasonCode: 'OVR_INCOME_VERIFIED', note: 'Three months of bank statements confirm PHP 56,000 salary.',
    });
    expect(rec.status).toBe(200);
    expect(rec.body.application.status).toBe('RECOMMENDED');
    expect(rec.body.recommendations[0]).toMatchObject({ isOverride: true, overrideReasonCode: 'OVR_INCOME_VERIFIED', amountCentavos: pesos(120_000) });

    const approved = await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'APPROVE' });
    expect(approved.status).toBe(200);
    expect(approved.body.application).toMatchObject({ status: 'APPROVED', approvedAmountCentavos: pesos(120_000), approvedTenorMonths: 36, approvedRateBpMonthly: 160 });
    expect(approved.body.approvals[0]).toMatchObject({ approverName: 'Rina Aquino', limitAtTimeCentavos: pesos(1_000_000) });

    await h.as('paolo', 'post', `/applications/${id}/acceptance`).expect(200);
    await h.as('marco', 'post', `/applications/${id}/booking/prepare`).expect(200);
    const booked = await h.as('ella', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': key('f2') });
    expect(booked.status).toBe(200);
    // 120,000 x 1.60% x 36 = 69,120 interest
    expect(booked.body.loanAccount).toMatchObject({ principalCentavos: pesos(120_000), totalInterestCentavos: pesos(69_120), tenorMonths: 36 });
  });

  it('lets the approver return the case to the officer with a note', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'COUNTER_OFFER', amountCentavos: pesos(100_000), tenorMonths: 36 }).expect(200);
    const r = await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'RETURN', note: 'Please attach payslips' });
    expect(r.body.application.status).toBe('REFERRED');
  });
});

describe('decision record reproducibility', () => {
  it('replay detects a stored decision that no longer matches its inputs', async () => {
    const { detail } = await h.submitted('CUST-001', 150_000, 24);
    const recId = detail.latestDecision.id;
    await h.ds.query(`UPDATE decision_records SET inputs = jsonb_set(inputs, '{kyc,sanctionsMatch}', 'true') WHERE id = $1`, [recId]);
    const r = await h.as('paolo', 'get', `/decisions/${recId}/replay`);
    expect(r.body.matches).toBe(false);
    expect(r.body.recomputed.outcome).toBe('DECLINE');
    expect(r.body.stored.outcome).toBe('APPROVE');
  });
});

describe('automated declines carry reason codes', () => {
  it.each([
    ['CUST-004', 50_000, 12, 'KO_SANCTIONS'],
    ['CUST-005', 80_000, 12, 'KO_AGE'],
    ['CUST-006', 60_000, 12, 'KO_DEFAULT'],
    ['CUST-007', 80_000, 12, 'DC_LOW_SCORE'],
  ])('%s is declined with %s', async (ref, amt, tenor, code) => {
    const { detail } = await h.submitted(ref as string, amt as number, tenor as number);
    expect(detail.application.status).toBe('DECLINED');
    expect(codes(detail)).toEqual([code]);
  });

  it('spec credit-decision "Sanctions decline writes case activity": a sanctions decline logs one SYSTEM decision row in the same move', async () => {
    const { detail } = await h.submitted('CUST-004', 50_000, 12);
    const all = detail.activities.filter((a: { action: string }) => a.action !== 'APPLICATION_CREATED' && a.action !== 'CONSENT_RECORDED' && a.action !== 'APPLICATION_SUBMITTED');
    // F6 (compliance-escalation) adds the escalation and the borrower notice in the same transaction; no other row.
    expect(all.map((a: { action: string }) => a.action).sort()).toEqual(['AML_ESCALATED', 'BORROWER_NOTIFIED', 'DECISION_DECLINE']);
    const after = all.filter((a: { action: string }) => a.action.startsWith('DECISION_'));
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ action: 'DECISION_DECLINE', actorRole: 'SYSTEM', fromStatus: 'SUBMITTED', toStatus: 'DECLINED' });
    expect(after[0].details).toMatchObject({ decisionRecordId: detail.latestDecision.id, ruleSetVersion: 'PL-RS-2', reasons: [expect.objectContaining({ code: 'KO_SANCTIONS' })] });
  });
});

describe('failure case: credit bureau outage', () => {
  it('routes to manual review instead of declining, then decides normally after the outage clears', async () => {
    await h.simulate('credit_bureau', 'outage');
    const { id, detail } = await h.submitted('CUST-001', 150_000, 24);
    expect(detail.application.status).toBe('PENDING_MANUAL_REVIEW');
    expect(codes(detail)).toEqual(['RF_BUREAU_UNAVAILABLE']);

    await h.simulate('credit_bureau', 'normal');
    const retried = await h.as('paolo', 'post', `/applications/${id}/retry-decision`);
    expect(retried.status).toBe(200);
    expect(retried.body.application.status).toBe('APPROVED');
    expect(retried.body.decisions).toHaveLength(2);
    expect(retried.body.decisions.map((d: { outcome: string }) => d.outcome)).toEqual(['PENDING_MANUAL_REVIEW', 'APPROVE']);
    for (const d of retried.body.decisions) {
      expect((await h.as('paolo', 'get', `/decisions/${d.id}/replay`)).body.matches).toBe(true);
    }
  });

  it('a bureau timeout behaves the same way', async () => {
    await h.simulate('credit_bureau', 'timeout');
    const { detail } = await h.submitted('CUST-002', 200_000, 36);
    expect(detail.application.status).toBe('PENDING_MANUAL_REVIEW');
  });
});
