import { pesos } from '@whitebank/shared';
import { Harness } from './helpers';

/**
 * Spec partner-intake (F4). The e2e database is seeded without demo cases, so Hannah Lopez, Mark Dela Cruz, Ana Dizon
 * and Paulo Esguerra have no open application (design, risks).
 */
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const SHEET = { fileName: 'cordillera-foods-hr-loan-requests-nov2026.xlsx', sizeBytes: 46_210 };
const EMAIL = { fileName: 'paulo.esguerra-application.eml', sizeBytes: 2_831_155 };
const UNMATCHED = { fileName: 'unmatched-sender-loan-request.eml', sizeBytes: 1_258_291 };

describe('Partner spreadsheet creates one draft per row', () => {
  it('Cordillera Foods spreadsheet (F4)', async () => {
    const r = await h.as('paolo', 'post', '/intake/spreadsheet', SHEET);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ kind: 'SPREADSHEET', fileName: SHEET.fileName, rows: 3, rowErrors: [] });
    expect(r.body.created.map((c: { applicantName: string }) => c.applicantName)).toEqual(['Hannah Lopez', 'Mark Dela Cruz', 'Ana Dizon']);
    expect(r.body.created[2].flags).toEqual(['Government ID number missing']);
    expect(r.body.created[0].flags).toEqual([]);
    // Each draft is a personal loan with the row's terms, its intake source and the file as a case document.
    const ana = (await h.as('paolo', 'get', `/applications/${r.body.created[2].id}`)).body;
    expect(ana.application).toMatchObject({ status: 'DRAFT', channel: 'EMAIL_INTAKE', requestedAmountCentavos: pesos(80_000), requestedTenorMonths: 12, consentGivenAt: null });
    expect(ana.application.intakeSource).toMatchObject({ fileName: `${SHEET.fileName} (row 4)`, provider: 'SIMULATED-OCR', flags: ['Government ID number missing'] });
    expect(ana.documents).toEqual([expect.objectContaining({ source: 'EMAIL_INTAKE', kind: 'INTAKE_FILE' })]);
    expect(ana.activities.map((a: { action: string }) => a.action)).toEqual(expect.arrayContaining(['APPLICATION_CREATED', 'INTAKE_EXTRACTED']));
    // The batch and its rows are kept.
    expect(await h.count('intake_batches', `kind = 'SPREADSHEET' AND drafts_created = 3 AND row_errors = 0`)).toBe(1);
    expect(await h.count('intake_rows', `status = 'CREATED'`)).toBe(3);
  });

  it('Same file again', async () => {
    await h.as('paolo', 'post', '/intake/spreadsheet', SHEET).expect(201);
    const again = await h.as('paolo', 'post', '/intake/spreadsheet', SHEET);
    expect(again.status).toBe(201);
    expect(again.body.created).toEqual([]);
    expect(again.body.rowErrors).toHaveLength(3);
    for (const e of again.body.rowErrors) expect(e.message).toContain('already has an open');
    expect(await h.count('applications')).toBe(3);
  });

  it('Wrong file type and size', async () => {
    const heic = await h.as('paolo', 'post', '/intake/spreadsheet', { fileName: 'payslip.heic', sizeBytes: 2_202_009 });
    expect(heic.status).toBe(400);
    expect(heic.body.errors[0].message).toContain('HEIC files are not accepted here');
    const big = await h.as('paolo', 'post', '/intake/spreadsheet', { fileName: 'cordillera-foods-hr-loan-requests-nov2026.xlsx', sizeBytes: 39_845_888 });
    expect(big.status).toBe(400);
    expect(big.body.errors[0].message).toContain('Files must be 10 MB or smaller');
    const bigPdf = await h.as('paolo', 'post', '/intake/email', { fileName: 'statement_scan.pdf', sizeBytes: 39_845_888 });
    expect(bigPdf.status).toBe(400);
    expect(bigPdf.body.errors[0].message).toContain('Files must be 10 MB or smaller');
    expect(await h.count('applications')).toBe(0);
    expect(await h.count('intake_batches')).toBe(0);
  });

  it('OCR outage on intake', async () => {
    await h.simulate('ocr', 'outage');
    expect((await h.as('paolo', 'post', '/intake/spreadsheet', SHEET)).status).toBe(503);
    expect((await h.as('paolo', 'post', '/intake/email', EMAIL)).status).toBe(503);
    expect(await h.count('applications')).toBe(0);
    expect(await h.count('intake_batches')).toBe(0);
  });

  it('Approver uploads', async () => {
    expect((await h.as('rina', 'post', '/intake/spreadsheet', SHEET)).status).toBe(403);
    expect((await h.as('rina', 'get', '/intake/samples')).status).toBe(403);
    expect(await h.count('applications')).toBe(0);
  });
});

describe('Email bundle creates one draft', () => {
  it('Email with a low-confidence field', async () => {
    const r = await h.as('paolo', 'post', '/intake/email', EMAIL);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ kind: 'EMAIL', rows: 1, rowErrors: [] });
    expect(r.body.created).toEqual([expect.objectContaining({ applicantName: 'Paulo Esguerra', flags: ['Tenor read at 71% confidence', 'Consent form missing'] })]);
    const d = (await h.as('paolo', 'get', `/applications/${r.body.created[0].id}`)).body;
    expect(d.application).toMatchObject({ channel: 'EMAIL_INTAKE', status: 'DRAFT', requestedAmountCentavos: pesos(100_000), requestedTenorMonths: 12, purpose: 'Education' });
    // No consent is taken from the file.
    expect(d.application).toMatchObject({ consentCreditCheckAt: null, consentDataProcessingAt: null, consentTermsAt: null, consentGivenAt: null });
    expect(d.activities.map((a: { action: string }) => a.action)).not.toContain('CONSENT_RECORDED');
  });

  it('Email for an unknown customer', async () => {
    const r = await h.as('paolo', 'post', '/intake/email', UNMATCHED);
    expect(r.status).toBe(400);
    expect(r.body.errors[0].message).toContain('could not be matched to a customer record');
    expect(await h.count('applications')).toBe(0);
    expect(await h.count('intake_batches')).toBe(0);
  });

  it('Email bundle by an approver', async () => {
    expect((await h.as('rina', 'post', '/intake/email', EMAIL)).status).toBe(403);
    expect(await h.count('applications')).toBe(0);
  });
});
