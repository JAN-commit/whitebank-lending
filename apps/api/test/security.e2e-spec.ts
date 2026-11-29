import { pesos } from '@whitebank/shared';
import { Harness, key } from './helpers';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

describe('authentication', () => {
  it('rejects requests without a token', async () => {
    const r = await h.http().get('/api/applications');
    expect(r.status).toBe(401);
    expect(r.body).toMatchObject({ code: 'UNAUTHENTICATED', status: 401 });
  });
  it('rejects a wrong password', async () => {
    const r = await h.http().post('/api/auth/login').send({ email: 'paolo.tan@whitebank.test', password: 'nope' });
    expect(r.status).toBe(401);
  });
  it('spec staff-sign-in "Public staff list is gone": no public demo users list', async () => {
    const r = await h.http().get('/api/auth/demo-users');
    expect(r.status).toBe(404);
    expect(JSON.stringify(r.body)).not.toContain('@whitebank.test');
  });
  it('a simulator mode change without a session is refused and changes nothing', async () => {
    const r = await h.http().put('/api/simulators/credit_bureau').send({ mode: 'outage' });
    expect(r.status).toBe(401);
    const modes = await h.as('paolo', 'get', '/simulators');
    expect(modes.body.find((m: { service: string }) => m.service === 'credit_bureau')?.mode).toBe('normal');
  });
});

describe('role boundaries (enforced by the API)', () => {
  it('spec assisted-application-stepper "Demo hint stays out of cases": only the customer catalog carries it', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    const detail = await h.as('paolo', 'get', `/applications/${id}`);
    expect(detail.status).toBe(200);
    const list = await h.as('paolo', 'get', '/applications');
    expect(list.status).toBe(200);
    for (const body of [detail.body, list.body]) expect(JSON.stringify(body)).not.toMatch(/demoHint|demo_hint/);
    for (const who of ['grace', 'paolo'] as const) {
      const catalog = await h.as(who, 'get', '/catalog/applicants');
      expect(catalog.status).toBe(200);
      const maria = catalog.body.find((a: { ref: string }) => a.ref === 'CUST-001');
      expect(maria.demoHint).toMatchObject({ outcome: 'Auto-approve', reason: 'score 742 (A)', amountCentavos: pesos(150_000), tenorMonths: 24, purpose: 'Home improvement' });
      expect(catalog.body.every((a: { demoHint?: { outcome?: string } }) => ['Auto-approve', 'Refer', 'Decline'].includes(a.demoHint?.outcome ?? ''))).toBe(true);
    }
  });

  it('spec assisted-application-stepper "Other roles cannot read the demo hint": only branch and loan officers read the catalog and quote', async () => {
    for (const who of ['rina', 'marco', 'ella'] as const) {
      const list = await h.as(who, 'get', '/catalog/applicants');
      expect(list.status).toBe(403);
      expect(list.body.code).toBe('FORBIDDEN_ROLE');
      expect(JSON.stringify(list.body)).not.toMatch(/demoHint|outcome|Auto-approve/);
      expect((await h.as(who, 'get', '/catalog/quote?amountCentavos=10000000&tenorMonths=12')).status).toBe(403);
    }
    for (const who of ['grace', 'paolo'] as const) {
      const list = await h.as(who, 'get', '/catalog/applicants');
      expect(list.status).toBe(200);
      expect(list.body.length).toBeGreaterThan(0);
      expect((await h.as(who, 'get', '/catalog/quote?amountCentavos=10000000&tenorMonths=12')).status).toBe(200);
    }
  });

  it('only branch and loan officers can create applications', async () => {
    for (const who of ['rina', 'marco'] as const) {
      const r = await h.as(who, 'post', '/applications', { applicantId: h.applicantId('CUST-001'), productId: h.productId });
      expect(r.status).toBe(403);
      expect(r.body.code).toBe('FORBIDDEN_ROLE');
    }
  });

  it('spec loan-booking "Other role confirms": a loan officer gets FORBIDDEN_ROLE from the guard', async () => {
    const id = await h.preparedBooking();
    const r = await h.as('paolo', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': key('lo') });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('FORBIDDEN_ROLE');
    expect(await h.count('loan_accounts')).toBe(0);
  });

  it('a loan officer cannot approve and an approver cannot book', async () => {
    const { id } = await h.submitted('CUST-003', 400_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' }).expect(200);
    expect((await h.as('paolo', 'post', `/applications/${id}/approval`, { action: 'APPROVE' })).status).toBe(403);
    expect((await h.as('miguel', 'post', `/applications/${id}/booking/prepare`)).status).toBe(403);
    expect((await h.as('miguel', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': key('x') })).status).toBe(403);
    expect((await h.as('marco', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' })).status).toBe(403);
  });

  it('spec staff-form-validation "Wrong role still blocked by the API": loan ops sending a valid recommendation gets 403', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36); // REFERRED: a loan officer could recommend now
    const r = await h.as('marco', 'post', `/applications/${id}/recommendation`, { action: 'DECLINE', overrideReasonCode: 'OVR_RISK_CONCERN', note: 'Loan ops should not be able to send this' });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('FORBIDDEN_ROLE');
    expect((await h.as('paolo', 'get', `/applications/${id}`)).body.application.status).toBe('REFERRED');
  });

  it('approvers and loan ops cannot view cases outside their queue', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36); // REFERRED, not yet recommended
    expect((await h.as('rina', 'get', `/applications/${id}`)).status).toBe(403);
    expect((await h.as('marco', 'get', `/applications/${id}`)).status).toBe(403);
    expect((await h.as('rina', 'get', '/applications')).body).toHaveLength(0);
    expect((await h.as('paolo', 'get', '/applications')).body).toHaveLength(1);
  });
});

describe('validation against product limits', () => {
  // Spec staff-form-validation "Server still rejects when the client check is skipped": the first row is a direct call.
  it.each([
    [{ requestedAmountCentavos: 0 }, 'requestedAmountCentavos'],
    [{ requestedAmountCentavos: pesos(19_999) }, 'requestedAmountCentavos'],
    [{ requestedAmountCentavos: pesos(500_001) }, 'requestedAmountCentavos'],
    [{ requestedTenorMonths: 5 }, 'requestedTenorMonths'],
    [{ requestedTenorMonths: 37 }, 'requestedTenorMonths'],
  ])('rejects %o', async (terms, field) => {
    const r = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-001'), productId: h.productId, ...terms });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION_FAILED');
    expect(r.body.errors.map((e: { field: string }) => e.field)).toContain(field);
  });

  it('rejects non-integer money (centavos only)', async () => {
    const r = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-001'), productId: h.productId, requestedAmountCentavos: 15000000.5 });
    expect(r.status).toBe(400);
  });

  it('saves an incomplete draft but refuses to submit it, and keeps it after re-entry', async () => {
    const created = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-001'), productId: h.productId, requestedAmountCentavos: pesos(150_000) });
    expect(created.status).toBe(201);
    const r = await h.as('paolo', 'post', `/applications/${created.body.id}/submit`);
    expect(r.status).toBe(400);
    expect(r.body.errors.map((e: { field: string }) => e.field).sort()).toEqual(['consentCreditCheck', 'consentDataProcessing', 'consentTerms', 'purpose', 'requestedTenorMonths']);
    const again = await h.as('paolo', 'get', `/applications/${created.body.id}`);
    expect(again.body.application).toMatchObject({ status: 'DRAFT', requestedAmountCentavos: pesos(150_000) });
  });

  it('rejects a counter-offer outside product limits', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    const r = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'COUNTER_OFFER', amountCentavos: pesos(600_000), tenorMonths: 36, overrideReasonCode: 'OVR_INCOME_VERIFIED', note: 'Long enough note here' });
    expect(r.status).toBe(400);
  });

  it('rejects actions in the wrong state', async () => {
    const { id } = await h.submitted('CUST-001', 150_000, 24); // APPROVED
    const r = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('INVALID_STATE');
  });
});

describe('authority limits', () => {
  it('spec permission-aware-actions "API still refuses an over-limit approval when called directly": blocks an approver above their limit and lets a higher-authority approver act', async () => {
    const { id, detail } = await h.submitted('CUST-003', 400_000, 36);
    expect(detail.latestDecision.result.reasons.map((r: { code: string }) => r.code)).toEqual(['RF_ABOVE_AUTO_LIMIT']);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' }).expect(200);

    const blocked = await h.as('miguel', 'post', `/applications/${id}/approval`, { action: 'APPROVE' });
    expect(blocked.status).toBe(403);
    expect(blocked.body).toMatchObject({ code: 'AUTHORITY_LIMIT_EXCEEDED', amountCentavos: pesos(400_000), limitCentavos: pesos(150_000) });
    const after = (await h.as('paolo', 'get', `/applications/${id}`)).body;
    expect(after.application.status).toBe('RECOMMENDED');
    expect(after.activities.map((a: { action: string }) => a.action)).toContain('APPROVAL_BLOCKED_AUTHORITY');

    const ok = await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'APPROVE' });
    expect(ok.status).toBe(200);
    expect(ok.body.application.status).toBe('APPROVED');
  });

  it('revamp-ui D3: the API still accepts a direct decline from an over-limit approver (the UI hides it; the API is less strict)', async () => {
    const { id } = await h.submitted('CUST-003', 400_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' }).expect(200);
    const r = await h.as('miguel', 'post', `/applications/${id}/approval`, { action: 'DECLINE', note: 'Declined by a direct API call' });
    expect(r.status).toBe(200);
    expect(r.body.application.status).toBe('DECLINED');
  });

  it('spec staff-form-validation "Business rule error goes to the banner" (API part): a second approver deciding an approved case gets 409 INVALID_STATE', async () => {
    const { id } = await h.submitted('CUST-003', 400_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' }).expect(200);
    await h.as('rina', 'post', `/applications/${id}/approval`, { action: 'APPROVE' }).expect(200);
    const late = await h.as('miguel', 'post', `/applications/${id}/approval`, { action: 'DECLINE', note: 'Too late, already decided' });
    expect(late.status).toBe(409);
    expect(late.body.code).toBe('INVALID_STATE');
  });

  it('allows approval exactly at the limit', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'COUNTER_OFFER', amountCentavos: pesos(150_000), tenorMonths: 36, overrideReasonCode: 'OVR_INCOME_VERIFIED', note: 'Verified income from statements' }).expect(200);
    expect((await h.as('miguel', 'post', `/applications/${id}/approval`, { action: 'APPROVE' })).status).toBe(200);
  });
});

describe('maker-checker', () => {
  it('the user who prepared a booking cannot confirm it (checked before the supervisor rule, build plan F1 item 5)', async () => {
    const id = await h.preparedBooking();
    const r = await h.as('marco', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': key('mc') });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('MAKER_CHECKER');
    expect(await h.count('loan_accounts')).toBe(0);
  });

  it('the database also refuses a booking checked by its maker', async () => {
    const id = await h.preparedBooking();
    await expect(h.ds.query(`UPDATE bookings SET checked_by_id = prepared_by_id WHERE application_id = $1`, [id])).rejects.toThrow(/check/i);
  });

  it('an override needs a reason code and a note', async () => {
    const { id } = await h.submitted('CUST-003', 400_000, 36);
    const r = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'COUNTER_OFFER', amountCentavos: pesos(300_000), tenorMonths: 36, overrideReasonCode: 'OVR_RISK_CONCERN', note: 'short' });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('OVERRIDE_REASON_REQUIRED');
  });
});
