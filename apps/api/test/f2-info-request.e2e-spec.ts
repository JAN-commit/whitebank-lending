import { pesos } from '@whitebank/shared';
import { Harness, key } from './helpers';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const REQUEST = { documents: ['BANK_STATEMENTS_3M'], message: 'Please upload your last 3 months of bank statements.' };

describe('F2 referred thin file: information request, statements, counter-offer, booking', () => {
  it('runs the PRD flow end to end', async () => {
    const { id, detail } = await h.submitted('CUST-002', 200_000, 36); // Joel, thin file, 612 (C)
    expect(detail.application.status).toBe('REFERRED');
    expect(detail.application.sla.targetHours).toBe(8);

    const req = await h.as('paolo', 'post', `/applications/${id}/info-request`, REQUEST);
    expect(req.status).toBe(200);
    expect(req.body.application).toMatchObject({ status: 'INFO_REQUESTED', sla: null });
    expect(req.body.application.infoRequest).toMatchObject({ documents: ['BANK_STATEMENTS_3M'], receivedAt: null });
    expect(req.body.activities.map((a: { action: string }) => a.action)).toEqual(expect.arrayContaining(['INFO_REQUESTED', 'BORROWER_NOTIFIED']));
    // The borrower message is a document request, not a decline notice (the case history labels it by kind).
    expect(req.body.activities.find((a: { action: string }) => a.action === 'BORROWER_NOTIFIED').details).toMatchObject({ kind: 'INFO_REQUEST' });
    // Cannot recommend while waiting for the borrower.
    expect((await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' })).status).toBe(409);

    const up = await h.as('paolo', 'post', `/applications/${id}/simulate-borrower-upload`);
    expect(up.status).toBe(200);
    expect(up.body.application.status).toBe('REFERRED');
    expect(up.body.application.statementAnalysis).toMatchObject({ months: 3, averageMonthlySalaryCentavos: pesos(56_000), recurringObligationsCentavos: pesos(6_000), provider: 'SIMULATED-STATEMENTS' });
    expect(up.body.application.sla.targetHours).toBe(8);
    expect(up.body.activities.map((a: { action: string }) => a.action)).toEqual(expect.arrayContaining(['DOCUMENTS_RECEIVED', 'STATEMENTS_ANALYSED', 'RETURNED_TO_REVIEW']));

    const rec = await h.as('paolo', 'post', `/applications/${id}/recommendation`, {
      action: 'COUNTER_OFFER', amountCentavos: pesos(120_000), tenorMonths: 36, overrideReasonCode: 'OVR_INCOME_VERIFIED', note: 'Statements confirm PHP 56,000 salary for 3 months',
    });
    expect(rec.body.application.status).toBe('RECOMMENDED');
    const appr = await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'APPROVE', note: 'Within authority' });
    expect(appr.body.application).toMatchObject({ status: 'APPROVED', approvedAmountCentavos: pesos(120_000), approvedTenorMonths: 36 });
    await h.as('paolo', 'post', `/applications/${id}/acceptance`).expect(200);
    await h.as('marco', 'post', `/applications/${id}/booking/prepare`).expect(200);
    const booked = await h.as('ella', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': key('f2') });
    expect(booked.status).toBe(200);
    expect((await h.as('paolo', 'get', `/applications/${id}`)).body.application.status).toBe('DISBURSED');
  });

  it('a statement analysis outage leaves the case waiting and is safe to retry', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/info-request`, REQUEST).expect(200);
    await h.simulate('statement_analysis', 'timeout');
    const r = await h.as('paolo', 'post', `/applications/${id}/simulate-borrower-upload`);
    expect(r.status).toBe(503);
    const d = (await h.as('paolo', 'get', `/applications/${id}`)).body;
    expect(d.application).toMatchObject({ status: 'INFO_REQUESTED', statementAnalysis: null });
    await h.simulate('statement_analysis', 'normal');
    expect((await h.as('paolo', 'post', `/applications/${id}/simulate-borrower-upload`)).body.application.status).toBe('REFERRED');
  });

  it('only loan officers request information, only on referred cases, with a known document', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    for (const who of ['grace', 'rina', 'marco'] as const) expect((await h.as(who, 'post', `/applications/${id}/info-request`, REQUEST)).status).toBe(403);
    expect((await h.as('paolo', 'post', `/applications/${id}/info-request`, { documents: ['SELFIE'], message: 'Please upload' })).status).toBe(400);
    const blank = await h.as('paolo', 'post', `/applications/${id}/info-request`, { documents: ['BANK_STATEMENTS_3M'], message: '        ' });
    expect(blank.status).toBe(400); // only spaces: trimmed before the length check
    expect(blank.body.errors[0]).toMatchObject({ field: 'message' });
    const approved = await h.submitted('CUST-001', 150_000, 24);
    expect((await h.as('paolo', 'post', `/applications/${approved.id}/info-request`, REQUEST)).status).toBe(409);
    expect((await h.as('paolo', 'post', `/applications/${id}/simulate-borrower-upload`)).status).toBe(409); // nothing requested yet
  });
});
