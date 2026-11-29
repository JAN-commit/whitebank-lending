import { pesos, regularInstallment } from '@whitebank/shared';
import { ALL_CONSENTS, Harness } from './helpers';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

describe('LND-INT-006 consent capture', () => {
  it('spec assisted-application-stepper "API refuses a submission without consent": records each of the three consents with time, version and channel, and blocks submission until all are given', async () => {
    const draft = await h.as('paolo', 'post', '/applications', {
      applicantId: h.applicantId('CUST-001'), productId: h.productId, requestedAmountCentavos: pesos(150_000), requestedTenorMonths: 24, purpose: 'Home improvement',
    });
    expect(draft.status).toBe(201);
    const blocked = await h.as('paolo', 'post', `/applications/${draft.body.id}/submit`);
    expect(blocked.status).toBe(400);
    expect(blocked.body.errors.map((e: { field: string }) => e.field)).toEqual(['consentCreditCheck', 'consentDataProcessing', 'consentTerms']);

    // Two of three is still not enough, and the error names the missing one.
    await h.as('paolo', 'patch', `/applications/${draft.body.id}`, { consentCreditCheck: true, consentDataProcessing: true }).expect(200);
    const partial = await h.as('paolo', 'post', `/applications/${draft.body.id}/submit`);
    expect(partial.status).toBe(400);
    expect(partial.body.errors).toEqual([{ field: 'consentTerms', message: 'Borrower consent required: Terms and conditions' }]);
    const mid = await h.as('paolo', 'get', `/applications/${draft.body.id}`);
    expect(mid.body.application.consentCreditCheckAt).toBeTruthy();
    expect(mid.body.application.consentTermsAt).toBeNull();
    expect(mid.body.application.consentGivenAt).toBeNull();

    await h.as('paolo', 'patch', `/applications/${draft.body.id}`, { consentTerms: true }).expect(200);
    const ok = await h.as('paolo', 'post', `/applications/${draft.body.id}/submit`);
    expect(ok.status).toBe(200);
    expect(ok.body.application).toMatchObject({ consentTermsVersion: 'PL-CONSENT-v2', consentChannel: 'BRANCH_ASSISTED' });
    expect(ok.body.application.consentGivenAt).toBeTruthy();
    const recorded = ok.body.activities.filter((a: { action: string }) => a.action === 'CONSENT_RECORDED');
    expect(recorded.map((a: { details: { consents: string[] } }) => a.details.consents)).toEqual(
      expect.arrayContaining([['CREDIT_CHECK', 'DATA_PROCESSING'], ['TERMS']]),
    );
  });

  it('logs a withdrawn consent on a draft and requires it again before submit', async () => {
    const draft = await h.as('paolo', 'post', '/applications', {
      applicantId: h.applicantId('CUST-001'), productId: h.productId, requestedAmountCentavos: pesos(150_000), requestedTenorMonths: 24, purpose: 'Home improvement', ...ALL_CONSENTS,
    });
    expect(draft.status).toBe(201);
    await h.as('paolo', 'patch', `/applications/${draft.body.id}`, { consentDataProcessing: false }).expect(200);
    const r = await h.as('paolo', 'post', `/applications/${draft.body.id}/submit`);
    expect(r.status).toBe(400);
    expect(r.body.errors.map((e: { field: string }) => e.field)).toEqual(['consentDataProcessing']);
    const after = await h.as('paolo', 'get', `/applications/${draft.body.id}`);
    const withdrawn = after.body.activities.find((a: { action: string }) => a.action === 'CONSENT_WITHDRAWN');
    expect(withdrawn.details.consents).toEqual(['DATA_PROCESSING']);
    expect(after.body.application.consentGivenAt).toBeNull();
  });

  it('rejects the old single consent flag', async () => {
    const r = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-001'), productId: h.productId, consent: true });
    expect(r.status).toBe(400);
  });
});

describe('LND-INT-007 duplicate application detection', () => {
  it('refuses a second open application for the same customer and product', async () => {
    const first = await h.draft('CUST-001', 150_000, 24);
    const dup = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-001'), productId: h.productId, ...ALL_CONSENTS });
    expect(dup.status).toBe(409);
    expect(dup.body).toMatchObject({ code: 'DUPLICATE_APPLICATION', existingApplicationId: first });
    // User-facing text names the case but never a raw status code.
    expect(dup.body.detail).toMatch(/\(APP-\d+\)\. Continue that one instead\.$/);
  });

  it('allows a new application once the previous one is declined', async () => {
    await h.submitted('CUST-004', 50_000, 12); // declined (sanctions)
    const again = await h.as('paolo', 'post', '/applications', { applicantId: h.applicantId('CUST-004'), productId: h.productId });
    expect(again.status).toBe(201);
  });

  it('two concurrent creates for the same customer produce exactly one application', async () => {
    const body = { applicantId: h.applicantId('CUST-002'), productId: h.productId };
    const rs = await Promise.all([1, 2, 3].map(() => h.as('paolo', 'post', '/applications', body)));
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await h.count('applications', 'applicant_id = $1', [h.applicantId('CUST-002')])).toBe(1);
  });
});

describe('LND-PC-006 rule set pinned at submission', () => {
  it('stores the rule set version on the application and decides with it', async () => {
    const { detail } = await h.submitted('CUST-001', 150_000, 24);
    expect(detail.application.ruleSetVersion).toBe('PL-RS-2');
    expect(detail.latestDecision.ruleSetVersion).toBe('PL-RS-2');
  });

  it('a retry after a product rule change still uses the pinned version', async () => {
    await h.simulate('credit_bureau', 'outage');
    const { id } = await h.submitted('CUST-001', 150_000, 24); // pending manual review, pinned to PL-RS-2
    // Publish a stricter rule set and make it the product's active one.
    await h.ds.query(`INSERT INTO rule_sets (version, config) SELECT 'PL-RS-3', jsonb_set(config, '{bands,approveMin}', '800') || '{"version":"PL-RS-3"}' FROM rule_sets WHERE version = 'PL-RS-2'`);
    await h.ds.query(`UPDATE products SET active_rule_set_version = 'PL-RS-3'`);
    await h.simulate('credit_bureau', 'normal');
    const retried = await h.as('paolo', 'post', `/applications/${id}/retry-decision`);
    expect(retried.body.latestDecision.ruleSetVersion).toBe('PL-RS-2');
    expect(retried.body.application.status).toBe('APPROVED'); // would be REFERRED under PL-RS-3 (742 < 800)
  });
});

describe('LND-CMP-002 disclosure before signing', () => {
  it('quotes the approved offer from core and stores what the borrower saw with the signature', async () => {
    const { id } = await h.submitted('CUST-001', 150_000, 24);
    const q = await h.as('paolo', 'get', `/applications/${id}/offer-quote`);
    expect(q.status).toBe(200);
    expect(q.body).toMatchObject({
      principalCentavos: pesos(150_000), totalInterestCentavos: pesos(43_200), totalRepayableCentavos: pesos(193_200),
      regularInstallmentCentavos: pesos(8_050), lastInstallmentCentavos: pesos(8_050), tenorMonths: 24, rateBpMonthly: 120,
    });
    expect(q.body.effectiveRatePctMonthly).toBeGreaterThan(2); // 1.20% add-on is about 2.2% effective per month
    expect(q.body.effectiveRatePctMonthly).toBeLessThan(2.4);

    const accepted = await h.as('paolo', 'post', `/applications/${id}/acceptance`);
    const signed = accepted.body.activities.find((a: { action: string }) => a.action === 'BORROWER_ACCEPTED_AND_SIGNED');
    expect(signed.details.disclosure).toMatchObject({ totalRepayableCentavos: pesos(193_200), regularInstallmentCentavos: pesos(8_050) });
  });

  it('the quote matches the schedule that gets booked', async () => {
    const id = await h.preparedBooking();
    const q = (await h.as('ella', 'get', `/applications/${id}/offer-quote`)).body;
    const booked = (await h.as('ella', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': 'quote-match-key-1' })).body;
    expect(booked.loanAccount.totalInterestCentavos).toBe(q.totalInterestCentavos);
  });
});

describe('LND-BKG-001 pre-booking checklist', () => {
  it('shows all items passed before booking', async () => {
    const id = await h.readyForBooking();
    const d = (await h.as('marco', 'get', `/applications/${id}`)).body;
    expect(d.preBookingChecklist.map((c: { id: string; passed: boolean }) => [c.id, c.passed])).toEqual([
      ['CONSENT', true], ['APPROVAL', true], ['TERMS', true], ['SIGNED', true], ['NO_LOAN', true],
    ]);
  });

  it('describes each item in plain words: peso amounts and channel labels, never raw codes', async () => {
    const id = await h.readyForBooking();
    const d = (await h.as('marco', 'get', `/applications/${id}`)).body;
    const detail = (itemId: string) => d.preBookingChecklist.find((c: { id: string }) => c.id === itemId).detail as string;
    expect(detail('TERMS')).toMatch(/^₱[\d,]+\.\d{2} over \d+ months$/);
    expect(detail('CONSENT')).toContain('branch-assisted');
    for (const c of d.preBookingChecklist) expect(c.detail).not.toMatch(/[A-Z]+_[A-Z]+/);
  });

  it('after booking, shows the checklist as checked before booking with the loan booked once, not an open item', async () => {
    const id = await h.preparedBooking();
    const c = await h.as('ella', 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': 'checklist-after-booking-1' });
    expect(c.status).toBe(200);
    const d = (await h.as('ella', 'get', `/applications/${id}`)).body;
    expect(d.preBookingChecklist.every((i: { passed: boolean }) => i.passed)).toBe(true);
    expect(d.preBookingChecklist.find((i: { id: string }) => i.id === 'NO_LOAN')).toMatchObject({ label: 'Booked once in core banking', detail: d.loanAccount.coreReference });
    // Display only: the prepare gate still sees the loan and refuses a second preparation.
    const again = await h.as('marco', 'post', `/applications/${id}/booking/prepare`);
    expect(again.status).toBe(409);
    expect(await h.count('loan_accounts')).toBe(1);
  });

  it('refuses to prepare a booking when a condition is not met', async () => {
    const id = await h.readyForBooking();
    await h.ds.query(`UPDATE applications SET consent_given_at = NULL WHERE id = $1`, [id]); // simulate missing consent
    const r = await h.as('marco', 'post', `/applications/${id}/booking/prepare`);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('PRE_BOOKING_CHECK_FAILED');
    expect(r.body.failed.map((f: { id: string }) => f.id)).toEqual(['CONSENT']);
    expect(await h.count('bookings')).toBe(0);
  });
});

describe('applicant name parts (revamp-ui, migration ApplicantNameParts)', () => {
  it('the seeded customers carry last, first and middle name; fullName stays the display name', async () => {
    const r = await h.as('paolo', 'get', '/catalog/applicants');
    expect(r.status).toBe(200);
    const maria = r.body.find((a: { ref: string }) => a.ref === 'CUST-001');
    expect(maria).toMatchObject({ fullName: 'Maria Santos', firstName: 'Maria', middleName: 'Villanueva', lastName: 'Santos' });
    const mark = r.body.find((a: { ref: string }) => a.ref === 'CUST-013');
    expect(mark).toMatchObject({ firstName: 'Mark', lastName: 'Dela Cruz' });
    expect(r.body.every((a: { middleName: string | null }) => !!a.middleName)).toBe(true);
  });
});

describe('capture form estimate (review fix: no rate or rounding of its own in the back office)', () => {
  it('each product carries the indicative rate, and the estimate from it equals the core quote', async () => {
    const products = await h.as('paolo', 'get', '/catalog/products');
    expect(products.status).toBe(200);
    const rateBp = products.body[0].indicativeRateBpMonthly;
    expect(Number.isInteger(rateBp)).toBe(true);
    const q = await h.as('paolo', 'get', '/catalog/quote?amountCentavos=10000033&tenorMonths=7');
    expect(q.status).toBe(200);
    expect(regularInstallment(10_000_033, rateBp, 7)).toBe(q.body.regularInstallmentCentavos);
  });
});
