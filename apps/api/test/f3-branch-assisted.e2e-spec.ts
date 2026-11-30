import { pesos } from '@whitebank/shared';
import { ALL_CONSENTS, Harness } from './helpers';

/**
 * Spec branch-assisted-capture (F3), and the F3 scenarios of credit-decision and loan-application. Grace Lim (branch
 * officer) captures Liza Navarro's PHP 300,000 application; OCR reads the payslip at PHP 64,000 against PHP 85,000
 * declared.
 */
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

async function lizaDraft() {
  const r = await h.as('grace', 'post', '/applications', {
    applicantId: h.applicantId('CUST-008'), productId: h.productId, requestedAmountCentavos: pesos(300_000), requestedTenorMonths: 24, purpose: 'Home improvement', ...ALL_CONSENTS,
  });
  expect(r.status).toBe(201);
  return r.body.id as string;
}
const scan = (id: string, document: string, who: 'grace' | 'paolo' | 'rina' = 'grace') => h.as(who, 'post', `/applications/${id}/scan`, { document });
const codes = (detail: { latestDecision: { result: { reasons: { code: string }[] } } }) => detail.latestDecision.result.reasons.map((r) => r.code);
const actions = (detail: { activities: { action: string }[] }) => detail.activities.map((a) => a.action);

describe('Scan a document on a draft', () => {
  it("Grace scans Liza's payslip (F3)", async () => {
    const id = await lizaDraft();
    const r = await scan(id, 'PAYSLIP');
    expect(r.status).toBe(200);
    expect(r.body.application.documentScans.PAYSLIP.incomeCentavos).toBe(pesos(64_000));
    expect(r.body.application.documentScans.PAYSLIP.fields).toEqual(expect.arrayContaining([{ name: 'Monthly income', value: '₱64,000.00' }]));
    const logged = r.body.activities.find((a: { action: string }) => a.action === 'DOCUMENT_SCANNED');
    expect(logged.details).toMatchObject({ document: 'PAYSLIP', incomeCentavos: pesos(64_000), mismatch: true });
    expect(r.body.documents.map((d: { source: string; title: string }) => [d.source, d.title])).toEqual([['OCR_SCAN', 'Payslip (OCR scan)']]);
    // The ID scan returns the full name, birth date and a masked ID number.
    const idScan = await scan(id, 'GOVERNMENT_ID');
    expect(idScan.status).toBe(200);
    expect(idScan.body.application.documentScans.GOVERNMENT_ID.fields).toEqual([
      { name: 'Full name', value: 'Liza Navarro' }, { name: 'Birth date', value: '1992-06-15' }, { name: 'ID number', value: expect.stringMatching(/^PSN-\*{4}-\*{4}-\d{4}$/) },
    ]);
  });

  it('OCR outage', async () => {
    const id = await lizaDraft();
    await h.simulate('ocr', 'outage');
    const r = await scan(id, 'PAYSLIP');
    expect(r.status).toBe(503);
    expect(r.body.code).toBe('EXTERNAL_SERVICE_UNAVAILABLE');
    const d = (await h.as('grace', 'get', `/applications/${id}`)).body;
    expect(d.application.documentScans).toBeNull();
    expect(d.documents).toEqual([]);
    expect(actions(d)).not.toContain('DOCUMENT_SCANNED');
    // A timeout fails the same way.
    await h.simulate('ocr', 'timeout');
    expect((await scan(id, 'PAYSLIP')).status).toBe(503);
  });

  it('Scan after submit', async () => {
    const { id } = await h.submitted('CUST-001', 150_000, 24);
    expect((await scan(id, 'PAYSLIP')).status).toBe(409);
  });

  it('Approver scans', async () => {
    const id = await lizaDraft();
    expect((await scan(id, 'PAYSLIP', 'rina')).status).toBe(403);
    expect((await h.as('grace', 'get', `/applications/${id}`)).body.application.documentScans).toBeNull();
  });

  it('Unknown document type', async () => {
    const id = await lizaDraft();
    const r = await scan(id, 'PASSPORT_PHOTO');
    expect(r.status).toBe(400);
    expect(r.body.errors.map((e: { field: string }) => e.field)).toContain('document');
  });
});

describe('A new payslip scan clears the income choice', () => {
  it('Rescan after a choice', async () => {
    const id = await lizaDraft();
    await scan(id, 'PAYSLIP').expect(200);
    await h.as('grace', 'patch', `/applications/${id}`, { incomeChoice: 'DECLARED' }).expect(200);
    const again = await scan(id, 'PAYSLIP');
    expect(again.status).toBe(200);
    expect(again.body.application.incomeChoice).toBeNull();
    // Both scans are kept as case documents.
    expect(again.body.documents.filter((d: { source: string }) => d.source === 'OCR_SCAN')).toHaveLength(2);
    const sub = await h.as('grace', 'post', `/applications/${id}/submit`);
    expect(sub.status).toBe(400);
    expect(sub.body.errors.map((e: { field: string }) => e.field)).toEqual(['incomeChoice']);
    await h.as('grace', 'patch', `/applications/${id}`, { incomeChoice: 'VERIFIED' }).expect(200);
    expect((await h.as('grace', 'post', `/applications/${id}/submit`)).status).toBe(200);
  });
});

describe('Income mismatch must be confirmed before submit', () => {
  it('Submit without a choice', async () => {
    const id = await lizaDraft();
    await scan(id, 'PAYSLIP').expect(200);
    const r = await h.as('grace', 'post', `/applications/${id}/submit`);
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION_FAILED');
    expect(r.body.errors).toEqual([{ field: 'incomeChoice', message: expect.stringContaining('₱64,000.00') }]);
    expect(r.body.errors[0].message).toContain('₱85,000.00');
  });

  it('Keep the declared income', async () => {
    const id = await lizaDraft();
    await scan(id, 'PAYSLIP').expect(200);
    await h.as('grace', 'patch', `/applications/${id}`, { incomeChoice: 'DECLARED' }).expect(200);
    const sub = await h.as('grace', 'post', `/applications/${id}/submit`);
    expect(sub.status).toBe(200);
    expect(sub.body.application.status).toBe('REFERRED');
    expect(codes(sub.body)).toEqual(expect.arrayContaining(['RF_INCOME_MISMATCH', 'RF_DECLARED_INCOME_KEPT']));
    expect(sub.body.latestDecision.inputs.application.incomeBasis).toBe('DECLARED');
    // Affordability on PHP 85,000: (9,000 obligations + 17,300 installment) / 85,000 = 30.9%; on the payslip it would be 41.0%.
    expect(sub.body.latestDecision.result.dtiPct).toBe(30.9);
    expect(codes(sub.body)).not.toContain('RF_DTI');
    const confirmed = sub.body.activities.find((a: { action: string }) => a.action === 'INCOME_CONFIRMED');
    expect(confirmed.details).toEqual({ choice: 'DECLARED', declaredCentavos: pesos(85_000), payslipCentavos: pesos(64_000), gapPct: 24.7 });
  });

  it('Choice without a mismatch', async () => {
    const maria = await h.draft('CUST-001', 150_000, 24);
    const before = await h.as('paolo', 'patch', `/applications/${maria}`, { incomeChoice: 'DECLARED' });
    expect(before.status).toBe(400);
    expect(before.body.errors).toEqual([{ field: 'incomeChoice', message: 'There is no income mismatch to confirm. Scan the payslip first.' }]);
    await scan(maria, 'PAYSLIP', 'paolo').expect(200);
    const after = await h.as('paolo', 'patch', `/applications/${maria}`, { incomeChoice: 'DECLARED' });
    expect(after.status).toBe(400);
    expect(after.body.errors[0].message).toBe('There is no income mismatch to confirm. Scan the payslip first.');
    expect((await h.as('paolo', 'get', `/applications/${maria}`)).body.application.incomeChoice).toBeNull();
  });

  it('Unreadable payslip blocks nothing', async () => {
    // Joel Reyes: the simulated payslip has no readable income and his record has no verified income.
    const joel = await h.draft('CUST-002', 200_000, 36);
    const s = await scan(joel, 'PAYSLIP', 'paolo');
    expect(s.body.application.documentScans.PAYSLIP.incomeCentavos).toBeNull();
    const sub = await h.as('paolo', 'post', `/applications/${joel}/submit`);
    expect(sub.status).toBe(200);
    expect(sub.body.application.status).toBe('REFERRED');
    expect(sub.body.latestDecision.inputs.applicant.verifiedMonthlyIncomeCentavos).toBeNull();
    expect(sub.body.latestDecision.inputs.applicant.verifiedIncomeSource).toBeUndefined();
  });
});

/** Spec credit-decision (F3 parts), through the API. */
describe('credit-decision: verified income and the kept declared income', () => {
  it('Declared income kept (F3)', async () => {
    const id = await lizaDraft();
    await scan(id, 'PAYSLIP').expect(200);
    await h.as('grace', 'patch', `/applications/${id}`, { incomeChoice: 'DECLARED' }).expect(200);
    const sub = await h.as('grace', 'post', `/applications/${id}/submit`);
    expect(sub.body.latestDecision.result.outcome).toBe('REFER');
    expect(codes(sub.body)).toContain('RF_DECLARED_INCOME_KEPT');
    expect(sub.body.activities.find((a: { action: string }) => a.action === 'DECISION_REFER')).toBeTruthy();
  });

  it('Scan differs from the record', async () => {
    const id = await lizaDraft();
    await scan(id, 'PAYSLIP').expect(200);
    // The record now says PHP 70,000; the decision must still use the payslip's PHP 64,000.
    await h.ds.query(`UPDATE applicants SET verified_monthly_income_centavos = $1 WHERE ref = 'CUST-008'`, [pesos(70_000)]);
    await h.as('grace', 'patch', `/applications/${id}`, { incomeChoice: 'VERIFIED' }).expect(200);
    const sub = await h.as('grace', 'post', `/applications/${id}/submit`);
    expect(sub.body.latestDecision.inputs.applicant).toMatchObject({ verifiedMonthlyIncomeCentavos: pesos(64_000), verifiedIncomeSource: 'PAYSLIP_SCAN' });
    expect(sub.body.latestDecision.inputs.application.incomeBasis).toBe('VERIFIED');
    expect((await h.as('paolo', 'get', `/decisions/${sub.body.latestDecision.id}/replay`)).body.matches).toBe(true);
  });

  it('No scan', async () => {
    const { detail } = await h.submitted('CUST-001', 150_000, 24);
    expect(detail.latestDecision.inputs.applicant).toMatchObject({ verifiedMonthlyIncomeCentavos: pesos(78_000), verifiedIncomeSource: 'APPLICANT_RECORD' });
    expect(detail.latestDecision.inputs.application.incomeBasis).toBeUndefined();
  });

  it('Payslip read as zero', async () => {
    const id = await lizaDraft();
    await scan(id, 'PAYSLIP').expect(200);
    await h.ds.query(`UPDATE applications SET document_scans = jsonb_set(document_scans, '{PAYSLIP,incomeCentavos}', '0') WHERE id = $1`, [id]);
    // No mismatch is raised at capture: submit needs no income choice.
    const sub = await h.as('grace', 'post', `/applications/${id}/submit`);
    expect(sub.status).toBe(200);
    expect(sub.body.latestDecision.inputs.applicant).toMatchObject({ verifiedMonthlyIncomeCentavos: pesos(64_000), verifiedIncomeSource: 'APPLICANT_RECORD' });
  });
});

/** Spec loan-application, requirement "Submit needs a complete application". */
describe('Submit needs a complete application (F3)', () => {
  it('Income choice missing', async () => {
    const id = await lizaDraft();
    await scan(id, 'PAYSLIP').expect(200);
    const r = await h.as('grace', 'post', `/applications/${id}/submit`);
    expect(r.status).toBe(400);
    expect(r.body.errors.map((e: { field: string }) => e.field)).toEqual(['incomeChoice']);
    const d = (await h.as('grace', 'get', `/applications/${id}`)).body;
    expect(d.application.status).toBe('DRAFT');
    expect(d.application.requestedAmountCentavos).toBe(pesos(300_000));
  });

  it('lists the income choice with the other missing items', async () => {
    const r0 = await h.as('grace', 'post', '/applications', { applicantId: h.applicantId('CUST-008'), productId: h.productId, requestedAmountCentavos: pesos(300_000) });
    await scan(r0.body.id, 'PAYSLIP').expect(200);
    const r = await h.as('grace', 'post', `/applications/${r0.body.id}/submit`);
    expect(r.status).toBe(400);
    expect(r.body.errors.map((e: { field: string }) => e.field)).toEqual(expect.arrayContaining(['requestedTenorMonths', 'purpose', 'incomeChoice']));
  });
});
