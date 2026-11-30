import { randomUUID } from 'node:crypto';
import { pesos } from '@whitebank/shared';
import { Harness } from './helpers';

// Spec loan-application: Scenarios no other e2e test fully proves (change add-loan-application-spec, tasks 3.8-3.20).
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const body = (extra: object = {}) => ({ applicantId: h.applicantId('CUST-001'), productId: h.productId, ...extra });
const appCount = () => h.count('applications');
const fields = (r: { body: { errors?: { field: string }[] } }) => (r.body.errors ?? []).map((e) => e.field);
const detail = async (id: string) => (await h.as('paolo', 'get', `/applications/${id}`)).body;

describe('loan-application: roles', () => {
  it('spec loan-application "Approver or loan ops creates an application": 403 and nothing is created', async () => {
    const before = await appCount();
    for (const who of ['rina', 'marco', 'ella'] as const) {
      const r = await h.as(who, 'post', '/applications', body());
      expect(r.status).toBe(403);
      expect(r.body.code).toBe('FORBIDDEN_ROLE');
    }
    expect(await appCount()).toBe(before);
  });

  it('spec loan-application "Approver edits or submits a draft": 403 on both and the draft is unchanged', async () => {
    const id = await h.draft('CUST-001', 150_000, 24);
    const edit = await h.as('rina', 'patch', `/applications/${id}`, { requestedAmountCentavos: pesos(200_000) });
    expect(edit.status).toBe(403);
    expect(edit.body.code).toBe('FORBIDDEN_ROLE');
    const submit = await h.as('rina', 'post', `/applications/${id}/submit`);
    expect(submit.status).toBe(403);
    expect(submit.body.code).toBe('FORBIDDEN_ROLE');
    expect((await detail(id)).application).toMatchObject({ status: 'DRAFT', requestedAmountCentavos: pesos(150_000) });
  });
});

describe('loan-application: create a draft', () => {
  it('spec loan-application "Unknown customer or product": 400 on that field and nothing is created', async () => {
    const before = await appCount();
    const noCustomer = await h.as('paolo', 'post', '/applications', body({ applicantId: randomUUID() }));
    expect(noCustomer.status).toBe(400);
    expect(noCustomer.body.code).toBe('VALIDATION_FAILED');
    expect(fields(noCustomer)).toEqual(['applicantId']);
    const noProduct = await h.as('paolo', 'post', '/applications', body({ productId: randomUUID() }));
    expect(noProduct.status).toBe(400);
    expect(noProduct.body.code).toBe('VALIDATION_FAILED');
    expect(fields(noProduct)).toEqual(['productId']);
    expect(await appCount()).toBe(before);
  });
});

describe('loan-application: terms and fields', () => {
  it('spec loan-application "Message names the product limits": the amount error names the product range', async () => {
    const r = await h.as('paolo', 'post', '/applications', body({ requestedAmountCentavos: pesos(500_001) }));
    expect(r.status).toBe(400);
    expect(r.body.errors).toEqual([{ field: 'requestedAmountCentavos', message: 'Amount must be between ₱20,000.00 and ₱500,000.00' }]);
  });

  it('spec loan-application "Home loan limits": PHP 500,000 or 30 months on a home loan is 400 and the message names the home loan range', async () => {
    const hl = await h.productIdFor('HL');
    const before = await appCount();
    const low = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-017'), productId: hl, requestedAmountCentavos: pesos(500_000), requestedTenorMonths: 180 });
    expect(low.status).toBe(400);
    expect(low.body.code).toBe('VALIDATION_FAILED');
    expect(low.body.errors).toEqual([{ field: 'requestedAmountCentavos', message: 'Amount must be between ₱1,000,000.00 and ₱15,000,000.00' }]);
    const short = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-017'), productId: hl, requestedAmountCentavos: pesos(4_500_000), requestedTenorMonths: 30 });
    expect(short.status).toBe(400);
    expect(short.body.code).toBe('VALIDATION_FAILED');
    expect(fields(short)).toEqual(['requestedTenorMonths']);
    expect(await appCount()).toBe(before);
  });

  it('spec loan-application "Money that is not whole centavos": 400 VALIDATION_FAILED and nothing is created', async () => {
    const before = await appCount();
    const r = await h.as('paolo', 'post', '/applications', body({ requestedAmountCentavos: 15000000.5 }));
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION_FAILED');
    expect(await appCount()).toBe(before);
  });

  it('spec loan-application "Out of limits on edit": 400 on the amount and the draft keeps its amount', async () => {
    const id = await h.draft('CUST-001', 150_000, 24);
    const r = await h.as('paolo', 'patch', `/applications/${id}`, { requestedAmountCentavos: pesos(600_000) });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION_FAILED');
    expect(fields(r)).toEqual(['requestedAmountCentavos']);
    expect((await detail(id)).application.requestedAmountCentavos).toBe(pesos(150_000));
  });

  it('spec loan-application "Purpose too long or an unknown field": 400 and nothing is created', async () => {
    const before = await appCount();
    const longPurpose = await h.as('paolo', 'post', '/applications', body({ purpose: 'x'.repeat(201) }));
    expect(longPurpose.status).toBe(400);
    expect(longPurpose.body.code).toBe('VALIDATION_FAILED');
    expect(fields(longPurpose)).toEqual(['purpose']);
    const unknownField = await h.as('paolo', 'post', '/applications', body({ branchCode: 'QC-01' }));
    expect(unknownField.status).toBe(400);
    expect(unknownField.body.code).toBe('VALIDATION_FAILED');
    expect(await appCount()).toBe(before);
  });
});

describe('loan-application: only a draft can be edited or submitted', () => {
  it('spec loan-application "Edit after submit": 409 INVALID_STATE and the amount is unchanged', async () => {
    const { id } = await h.submitted('CUST-001', 150_000, 24);
    const r = await h.as('paolo', 'patch', `/applications/${id}`, { requestedAmountCentavos: pesos(200_000) });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('INVALID_STATE');
    expect((await detail(id)).application.requestedAmountCentavos).toBe(pesos(150_000));
  });

  it('spec loan-application "Submit twice": 409 INVALID_STATE and no second decision', async () => {
    const { id } = await h.submitted('CUST-001', 150_000, 24);
    const r = await h.as('paolo', 'post', `/applications/${id}/submit`);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('INVALID_STATE');
    expect(await h.count('decision_records', 'application_id = $1', [id])).toBe(1);
  });
});

describe('loan-application: consents, submit and history', () => {
  it('spec loan-application "Consents given in two steps": each consent has its own time, with version and channel', async () => {
    const created = await h.as('paolo', 'post', '/applications', body({ requestedAmountCentavos: pesos(150_000), requestedTenorMonths: 24, purpose: 'Home improvement' }));
    expect(created.status).toBe(201);
    const id = created.body.id;
    await h.as('paolo', 'patch', `/applications/${id}`, { consentCreditCheck: true, consentDataProcessing: true }).expect(200);
    // Step one stamps only the two consents given; the third stays empty.
    const step1 = (await detail(id)).application;
    expect(step1.consentCreditCheckAt).toBeTruthy();
    expect(step1.consentDataProcessingAt).toBeTruthy();
    expect(step1.consentTermsAt).toBeNull();
    await h.as('paolo', 'patch', `/applications/${id}`, { consentTerms: true }).expect(200);
    const ok = await h.as('paolo', 'post', `/applications/${id}/submit`);
    expect(ok.status).toBe(200);
    const a = ok.body.application;
    // Step two stamps the third consent and leaves the first two times as they were.
    expect(a.consentTermsAt).toBeTruthy();
    expect(a.consentCreditCheckAt).toBe(step1.consentCreditCheckAt);
    expect(a.consentDataProcessingAt).toBe(step1.consentDataProcessingAt);
    expect(a).toMatchObject({ consentTermsVersion: 'PL-CONSENT-v2', consentChannel: 'BRANCH_ASSISTED' });
  });

  it('spec loan-application "Submit and decide": the response is the decided case with the rule set pinned', async () => {
    const id = await h.draft('CUST-001', 150_000, 24);
    const r = await h.as('paolo', 'post', `/applications/${id}/submit`);
    expect(r.status).toBe(200);
    expect(r.body.application.status).toBe('APPROVED');
    expect(r.body.application.ruleSetVersion).toBeTruthy();
    expect(r.body.latestDecision.ruleSetVersion).toBe(r.body.application.ruleSetVersion);
  });

  it('spec loan-application "History of a submitted application": created, consent and submitted rows by Paolo Tan', async () => {
    const { detail: d } = await h.submitted('CUST-001', 150_000, 24);
    const first = d.activities.slice(0, 3);
    const actions = first.map((x: { action: string }) => x.action);
    // Created and consent rows are written in one transaction, so they share a timestamp: their order is not asserted.
    expect(actions.slice(0, 2).sort()).toEqual(['APPLICATION_CREATED', 'CONSENT_RECORDED']);
    expect(actions[2]).toBe('APPLICATION_SUBMITTED');
    for (const x of first) {
      expect(x.actorName).toBe('Paolo Tan');
      expect(x.createdAt).toBeTruthy();
    }
  });

  it('spec loan-application "Draft edit is logged": a draft updated row by Paolo Tan with the new amount', async () => {
    const id = await h.draft('CUST-001', 150_000, 24);
    await h.as('paolo', 'patch', `/applications/${id}`, { requestedAmountCentavos: pesos(200_000) }).expect(200);
    const row = (await detail(id)).activities.find((x: { action: string }) => x.action === 'DRAFT_UPDATED');
    expect(row).toMatchObject({ actorName: 'Paolo Tan', details: { requestedAmountCentavos: pesos(200_000) } });
  });
});

describe('loan-application: intake drafts (F4)', () => {
  it('spec loan-application "Intake draft channel": each draft from the Cordillera Foods spreadsheet has channel Email intake', async () => {
    const r = await h.as('paolo', 'post', '/intake/spreadsheet', { fileName: 'cordillera-foods-hr-loan-requests-nov2026.xlsx', sizeBytes: 46_210 });
    expect(r.status).toBe(201);
    expect(r.body.created).toHaveLength(3);
    for (const c of r.body.created) {
      const d = await detail(c.id);
      expect(d.application).toMatchObject({ status: 'DRAFT', channel: 'EMAIL_INTAKE' });
      expect(d.activities.find((x: { action: string }) => x.action === 'APPLICATION_CREATED').details).toMatchObject({ channel: 'EMAIL_INTAKE' });
    }
    const list = (await h.as('paolo', 'get', '/applications')).body as { channel: string }[];
    expect(list.filter((a) => a.channel === 'EMAIL_INTAKE')).toHaveLength(3);
  });
});
