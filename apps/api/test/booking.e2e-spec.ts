import { Harness, key } from './helpers';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const confirm = (id: string, k: string, who: 'ella' | 'marco' = 'ella') => h.as(who, 'post', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': k });

describe('duplicate booking protection', () => {
  it('replays the same response for a repeated Idempotency-Key and creates nothing new', async () => {
    const id = await h.preparedBooking();
    const k = key('dup');
    const first = await confirm(id, k);
    const second = await confirm(id, k);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.replayed).toBe(true);
    expect(second.body.loanAccount.coreReference).toBe(first.body.loanAccount.coreReference);
    expect(await h.count('loan_accounts')).toBe(1);
    expect(await h.count('disbursements')).toBe(1);
    expect(await h.count('sim_core_loans')).toBe(1);
    expect(await h.count('sim_disbursements')).toBe(1);
  });

  it('refuses a second booking with a new key once the loan is disbursed', async () => {
    const id = await h.preparedBooking();
    await confirm(id, key('a')).expect(200);
    const again = await confirm(id, key('b'));
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('ALREADY_BOOKED');
    expect(await h.count('loan_accounts')).toBe(1);
  });

  it('handles concurrent confirms (double-click, two tabs) with exactly one loan and one payout', async () => {
    const id = await h.preparedBooking();
    const k = key('race');
    const results = await Promise.all([confirm(id, k), confirm(id, k), confirm(id, key('other1')), confirm(id, key('other2')), confirm(id, k)]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses.every((s) => s === 200 || s === 409)).toBe(true);
    expect(results.filter((r) => r.status === 200 && r.body.replayed === false)).toHaveLength(1);
    expect(await h.count('loan_accounts')).toBe(1);
    expect(await h.count('disbursements')).toBe(1);
    expect(await h.count('repayment_schedule')).toBe(24);
  });

  it('rejects reusing a key for a different application', async () => {
    const a = await h.preparedBooking('CUST-001');
    const k = key('reuse');
    await confirm(a, k).expect(200);
    const b = await h.preparedBooking('CUST-001');
    const r = await confirm(b, k);
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('requires an Idempotency-Key header', async () => {
    const id = await h.preparedBooking();
    const r = await h.as('ella', 'post', `/applications/${id}/booking/confirm`);
    expect(r.status).toBe(400);
  });

  it('cannot prepare a second booking for the same application', async () => {
    const id = await h.preparedBooking();
    const r = await h.as('ella', 'post', `/applications/${id}/booking/prepare`);
    expect(r.status).toBe(409);
  });
});

describe('safe retry after core banking failures', () => {
  it('timeout after the core created the loan: retry recovers that loan, no duplicate', async () => {
    const id = await h.preparedBooking();
    await h.simulate('core_banking', 'timeout');
    const failed = await confirm(id, key('t1'));
    expect(failed.status).toBe(502);
    expect(failed.body).toMatchObject({ code: 'BOOKING_FAILED', retryable: true, kind: 'timeout' });
    let d = (await h.as('ella', 'get', `/applications/${id}`)).body;
    expect(d.application.status).toBe('BOOKING_FAILED');
    expect(d.loanAccount).toBeNull();
    expect(await h.count('sim_core_loans')).toBe(1); // core did create it; we just never heard back

    await h.simulate('core_banking', 'normal');
    const retry = await confirm(id, key('t2'));
    expect(retry.status).toBe(200);
    expect(retry.body.status).toBe('DISBURSED');
    expect(await h.count('sim_core_loans')).toBe(1);
    expect(await h.count('loan_accounts')).toBe(1);
    d = (await h.as('ella', 'get', `/applications/${id}`)).body;
    const booked = d.activities.find((a: { action: string }) => a.action === 'LOAN_BOOKED');
    expect(booked.details).toMatchObject({ recoveredExistingCoreLoan: true, attempt: 2 });
    expect(d.activities.map((a: { action: string }) => a.action)).toContain('BOOKING_FAILED');
  });

  it('core outage: nothing is created, retry books normally', async () => {
    const id = await h.preparedBooking();
    await h.simulate('core_banking', 'outage');
    expect((await confirm(id, key('o1'))).status).toBe(502);
    expect(await h.count('sim_core_loans')).toBe(0);
    await h.simulate('core_banking', 'normal');
    expect((await confirm(id, key('o2'))).status).toBe(200);
    expect(await h.count('loan_accounts')).toBe(1);
  });

  it('disbursement timeout: loan stays booked, retry pays out exactly once', async () => {
    const id = await h.preparedBooking();
    await h.simulate('disbursement', 'timeout');
    expect((await confirm(id, key('d1'))).status).toBe(502);
    const d = (await h.as('ella', 'get', `/applications/${id}`)).body;
    expect(d.application.status).toBe('BOOKED');
    expect(d.disbursement).toBeNull();
    expect(await h.count('sim_disbursements')).toBe(1);

    await h.simulate('disbursement', 'normal');
    const retry = await confirm(id, key('d2'));
    expect(retry.status).toBe(200);
    expect(retry.body.status).toBe('DISBURSED');
    expect(await h.count('sim_disbursements')).toBe(1);
    expect(await h.count('disbursements')).toBe(1);
    expect(await h.count('loan_accounts')).toBe(1);
  });
});

/** PRD 4.1 and spec loan-booking "Only a loan operations supervisor confirms" (design D4: maker-checker, then supervisor). */
describe('only a loan operations supervisor confirms', () => {
  const actions = async (id: string) => ((await h.as('ella', 'get', `/applications/${id}`)).body.activities as { action: string; actorName: string; toStatus: string | null }[]);

  it('loan ops confirming a booking someone else prepared: 403 CHECKER_NOT_SUPERVISOR, nothing booked, refusal recorded', async () => {
    const id = await h.preparedBooking('CUST-001', 'ella');
    const r = await confirm(id, key('ns'), 'marco');
    expect(r.status).toBe(403);
    expect(r.headers['content-type']).toContain('application/problem+json');
    expect(r.body).toMatchObject({ code: 'CHECKER_NOT_SUPERVISOR', status: 403, detail: 'Only a loan operations supervisor can confirm a booking.' });
    expect(await h.count('loan_accounts')).toBe(0);
    expect(await h.count('disbursements')).toBe(0);
    expect(await h.count('sim_core_loans')).toBe(0);
    expect(await h.count('idempotency_keys')).toBe(0);
    expect((await h.as('ella', 'get', `/applications/${id}`)).body.application.status).toBe('BOOKING_PENDING_CHECK');
    const refused = (await actions(id)).filter((a) => a.action === 'BOOKING_CONFIRM_REFUSED');
    expect(refused).toHaveLength(1);
    expect(refused[0]).toMatchObject({ actorName: 'Marco Bautista', toStatus: null });
  });

  it('spec permission-aware-actions "API still refuses the maker when called directly": the supervisor prepares (allowed) but cannot confirm her own booking: 403 MAKER_CHECKER', async () => {
    const id = await h.preparedBooking('CUST-001', 'ella');
    const r = await confirm(id, key('own'), 'ella');
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('MAKER_CHECKER');
    expect(await h.count('loan_accounts')).toBe(0);
  });

  it('loan ops retrying a failed booking: 403 CHECKER_NOT_SUPERVISOR, still BOOKING_FAILED, nothing booked', async () => {
    const id = await h.preparedBooking('CUST-001', 'ella');
    await h.simulate('core_banking', 'timeout');
    // Ella prepared, so the first confirm must come from another supervisor; there is none in the seed, so promote Marco for one call.
    await h.ds.query(`UPDATE users SET role = 'LOAN_OPS_SUPERVISOR' WHERE email = 'marco.bautista@whitebank.test'`);
    expect((await confirm(id, key('f1'), 'marco')).status).toBe(502);
    await h.ds.query(`UPDATE users SET role = 'LOAN_OPS' WHERE email = 'marco.bautista@whitebank.test'`);
    await h.simulate('core_banking', 'normal');
    const r = await confirm(id, key('f2'), 'marco');
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('CHECKER_NOT_SUPERVISOR');
    expect((await h.as('ella', 'get', `/applications/${id}`)).body.application.status).toBe('BOOKING_FAILED');
    expect(await h.count('loan_accounts')).toBe(0);
  });

  it('supervisor retry of a failed booking Marco prepared uses the same booking key: one core loan, one account', async () => {
    const id = await h.preparedBooking();
    await h.simulate('core_banking', 'timeout');
    expect((await confirm(id, key('r1'))).status).toBe(502);
    await h.simulate('core_banking', 'normal');
    expect((await confirm(id, key('r2'))).status).toBe(200);
    const [{ booking_key }] = await h.ds.query(`SELECT booking_key FROM bookings WHERE application_id = $1`, [id]);
    const [{ idem }] = await h.ds.query(`SELECT idempotency_key AS idem FROM sim_core_loans`);
    expect(idem).toBe(booking_key);
    expect(await h.count('sim_core_loans')).toBe(1);
    expect(await h.count('loan_accounts')).toBe(1);
  });

  it('the maker reusing the supervisor key gets MAKER_CHECKER, never the stored response', async () => {
    const id = await h.preparedBooking();
    const k = key('steal');
    await confirm(id, k).expect(200);
    const r = await confirm(id, k, 'marco');
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('MAKER_CHECKER');
    expect(r.body.loanAccount).toBeUndefined();
  });

  it('loan ops on a case it cannot view (not approved): 404 and no activity row', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36); // REFERRED, not approved
    const r = await confirm(id, key('hidden'), 'marco');
    expect(r.status).toBe(404);
    expect(await h.count('case_activities', `application_id = $1 AND action = 'BOOKING_CONFIRM_REFUSED'`, [id])).toBe(0);
  });
});
