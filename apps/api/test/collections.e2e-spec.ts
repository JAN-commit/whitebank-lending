import { pesos } from '@whitebank/shared';
import { Harness, key } from './helpers';

/**
 * Spec collections (PRD F7): the daily delinquency feed, calls and promises under the fair collection rules,
 * restructuring and write-off within authority, booked once in simulated core servicing, and the collections demo
 * clock. Each test is named after its Scenario. The collections rules run on the demo clock, set through the API.
 */
const h = new Harness();
const manila = (local: string) => `${local}+08:00`;
const MONDAY = manila('2026-11-30T10:00:00'); // a Monday at 10:00 in Manila
const SUNDAY = manila('2026-11-29T10:00:00');

const TERESA = 'LN-2025-0387'; // 34 days past due, PHP 74,210 outstanding
const CELSO = 'LN-2024-0791'; // 47 days past due, PHP 312,400 outstanding (above Miguel's PHP 150,000)
const ARNEL = 'LN-2024-0874'; // 128 days past due, PHP 46,300 outstanding
const RODEL = 'LN-2024-0918'; // 102 days past due, PHP 186,500 outstanding (above Miguel's PHP 150,000)

type Row = { loanNo: string; bucket: string; outstandingCentavos: number; promise: { amountCentavos: number; promisedDate: string; broken: boolean } | null };
type Activity = { action: string; actorName: string; actorRole: string; details: Record<string, unknown> };

const setClock = (at: string | null) => h.as('jun', 'put', '/collections/clock', { at });
const runFeed = () => h.as('jun', 'post', '/collections/feed/run').expect(200);
const acct = (no: string) => `/collections/accounts/${no}`;
const detail = async (no: string) => (await h.as('jun', 'get', acct(no)).expect(200)).body;
const actions = async (no: string) => ((await detail(no)).activities as Activity[]).map((a) => a.action);
const queue = async () => (await h.as('jun', 'get', '/collections/queue').expect(200)).body as Row[];

async function requested(no: string) {
  await h.as('jun', 'post', `${acct(no)}/restructure/request`, { reason: 'Reduced hours at work; asks for a lower monthly amount.' }).expect(200);
}
async function proposed(no: string, tenor = 24, holiday = 1) {
  await requested(no);
  await h.as('jun', 'post', `${acct(no)}/restructure/propose`, { newTenorMonths: tenor, holidayMonths: holiday }).expect(200);
}
const recommend = (no: string) => h.as('jun', 'post', `${acct(no)}/write-off/recommend`, { justification: 'Over 90 days past due; field visit found the borrower no longer at the address.' });

beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(async () => {
  await h.reset();
  await setClock(MONDAY).expect(200);
});

describe('Daily delinquency feed', () => {
  it('Load the feed', async () => {
    const run = await runFeed();
    expect(run.body).toMatchObject({ feedRef: 'DLQ-20261130', asOfDate: '2026-11-30', runByName: 'Jun Ramos' });
    const rows = await queue();
    expect(rows.find((r) => r.loanNo === TERESA)).toMatchObject({ bucket: '31-60', outstandingCentavos: pesos(74_210) });
    expect(rows.find((r) => r.loanNo === ARNEL)!.bucket).toBe('90+');
    expect((await detail(TERESA)).activities[0]).toMatchObject({ action: 'FEED_PLACED', actorRole: 'SYSTEM' });
  });

  it('Load twice', async () => {
    const first = await runFeed();
    const second = await runFeed();
    expect(second.body.newAccounts).toBe(0);
    expect(await h.count('collection_accounts')).toBe(first.body.accountsInFeed);
    const dupes = await h.ds.query(`SELECT loan_no FROM collection_accounts GROUP BY loan_no HAVING count(*) > 1`);
    expect(dupes).toEqual([]);
    expect(await actions(TERESA)).not.toContain('FEED_UPDATED'); // nothing changed, nothing logged
  });

  it('code review fix: a balance change with the same days past due is logged as FEED_UPDATED', async () => {
    await runFeed();
    // Stands in for yesterday's figure: the next feed brings the balance back to PHP 74,210 at the same DPD.
    await h.ds.query(`UPDATE collection_accounts SET outstanding_centavos = $1 WHERE loan_no = $2`, [pesos(75_000), TERESA]);
    await runFeed();
    const upd = ((await detail(TERESA)).activities as Activity[]).find((a) => a.action === 'FEED_UPDATED');
    expect(upd).toMatchObject({
      actorRole: 'SYSTEM',
      details: { from: { outstandingCentavos: pesos(75_000) }, to: { outstandingCentavos: pesos(74_210) } },
    });
    const { from, to } = upd!.details as { from: { daysPastDue: number }; to: { daysPastDue: number } };
    expect(to.daysPastDue).toBe(from.daysPastDue);
  });

  it('Feed outage', async () => {
    for (const mode of ['outage', 'timeout'] as const) {
      await h.simulate('delinquency_feed', mode);
      const r = await h.as('jun', 'post', '/collections/feed/run');
      expect(r.status).toBe(503);
      expect(r.body).toMatchObject({ code: 'EXTERNAL_SERVICE_UNAVAILABLE', service: 'delinquency_feed' });
      expect(await h.count('collection_accounts')).toBe(0);
      expect(await h.count('collection_feed_runs')).toBe(0);
    }
    await h.simulate('delinquency_feed', 'normal');
  });
});

describe('Calls and promises within fair collection rules', () => {
  beforeEach(() => runFeed());

  it('Call and promise', async () => {
    const call = await h.as('jun', 'post', `${acct(TERESA)}/calls`, { outcome: 'SPOKE_TO_BORROWER', note: 'Spoke to borrower' });
    expect(call.status).toBe(200);
    expect(call.body.contacts[0]).toMatchObject({ channel: 'CALL', outcome: 'SPOKE_TO_BORROWER', note: 'Spoke to borrower', byName: 'Jun Ramos', contactDate: '2026-11-30' });
    const p = await h.as('jun', 'post', `${acct(TERESA)}/promises`, { amountCentavos: pesos(5_000), promisedDate: '2026-12-07' });
    expect(p.status).toBe(200);
    const acts = p.body.activities as Activity[];
    expect(acts.find((a) => a.action === 'CALL_LOGGED')).toMatchObject({ actorName: 'Jun Ramos', actorRole: 'COLLECTIONS' });
    expect(acts.find((a) => a.action === 'PROMISE_RECORDED')).toMatchObject({ actorName: 'Jun Ramos', details: { amountCentavos: pesos(5_000), promisedDate: '2026-12-07' } });
    expect((await queue()).find((r) => r.loanNo === TERESA)!.promise).toMatchObject({ amountCentavos: pesos(5_000), promisedDate: '2026-12-07', broken: false });

    // A promise whose date has passed shows as broken.
    await setClock(manila('2026-12-08T10:00:00')).expect(200);
    expect((await queue()).find((r) => r.loanNo === TERESA)!.promise).toMatchObject({ promisedDate: '2026-12-07', broken: true });
  });

  it('Call on Sunday', async () => {
    await setClock(SUNDAY).expect(200);
    const r = await h.as('jun', 'post', `${acct(TERESA)}/calls`, { outcome: 'NO_ANSWER' });
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('CONTACT_RULE_BLOCKED');
    expect(r.body.detail).toContain('Sundays');
    expect(await actions(TERESA)).toContain('CALL_BLOCKED');
    expect(await h.count('collection_activities', `action = 'CALL_LOGGED'`)).toBe(0);
  });

  it('Promise out of range', async () => {
    const url = `${acct(TERESA)}/promises`;
    expect((await h.as('jun', 'post', url, { amountCentavos: pesos(5_000), promisedDate: '2026-11-29' })).status).toBe(400); // yesterday
    expect((await h.as('jun', 'post', url, { amountCentavos: pesos(5_000), promisedDate: '2026-12-31' })).status).toBe(400); // 31 days ahead
    expect((await h.as('jun', 'post', url, { amountCentavos: pesos(74_210) + 1, promisedDate: '2026-12-07' })).status).toBe(400); // above the balance
    expect(await h.count('collection_promises p JOIN collection_accounts a ON a.id = p.account_id', 'a.loan_no = $1', [TERESA])).toBe(0);
    // The edges are accepted: today, 30 days ahead, the whole balance.
    await h.as('jun', 'post', url, { amountCentavos: pesos(74_210), promisedDate: '2026-12-30' }).expect(200);
  });
});

describe('Restructuring within authority', () => {
  beforeEach(() => runFeed());

  it('Above authority, then approved', async () => {
    await proposed(CELSO);
    const miguel = await h.as('miguel', 'post', `${acct(CELSO)}/restructure/approve`, {});
    expect(miguel.status).toBe(403);
    expect(miguel.body.code).toBe('AUTHORITY_LIMIT_EXCEEDED');
    expect(await actions(CELSO)).toContain('RESTRUCTURE_APPROVAL_BLOCKED_AUTHORITY');
    expect(await h.count('sim_core_servicing')).toBe(0);

    const rina = await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {});
    expect(rina.status).toBe(200);
    expect(rina.body.restructures[0]).toMatchObject({ status: 'BOOKED', decidedByName: 'Rina Aquino', approverLimitCentavos: pesos(1_000_000) });
    expect(rina.body.account).toMatchObject({ status: 'RESTRUCTURED', bucket: 'Current', daysPastDue: 0 });
    expect(await h.count('restructures', `status = 'BOOKED'`)).toBe(1);
    expect(await h.count('sim_core_servicing', 'loan_no = $1', [CELSO])).toBe(1);
  });

  it('Approve before a proposal', async () => {
    await requested(TERESA);
    const r = await h.as('rina', 'post', `${acct(TERESA)}/restructure/approve`, {});
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('INVALID_STATE');
    expect((await detail(TERESA)).restructures[0].status).toBe('REQUESTED');
  });

  it('Proposal out of bounds', async () => {
    await requested(TERESA);
    const url = `${acct(TERESA)}/restructure/propose`;
    expect((await h.as('jun', 'post', url, { newTenorMonths: 48, holidayMonths: 0 })).status).toBe(400);
    expect((await h.as('jun', 'post', url, { newTenorMonths: 12, holidayMonths: 4 })).status).toBe(400);
    expect((await detail(TERESA)).restructures[0].status).toBe('REQUESTED');
  });

  it('Reject note too short', async () => {
    await proposed(TERESA);
    expect((await h.as('rina', 'post', `${acct(TERESA)}/restructure/reject`, { note: 'no' })).status).toBe(400);
    expect((await detail(TERESA)).restructures[0].status).toBe('PROPOSED');
    const ok = await h.as('rina', 'post', `${acct(TERESA)}/restructure/reject`, { note: 'Ask for a payslip showing the reduced hours first' });
    expect(ok.status).toBe(200);
    expect(ok.body.restructures[0]).toMatchObject({ status: 'REJECTED', decidedByName: 'Rina Aquino' });
  });
});

describe('Restructure booked once in core servicing', () => {
  beforeEach(() => runFeed());

  it('Approve sent twice', async () => {
    await proposed(CELSO);
    const first = await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {}).expect(200);
    expect(first.body.replayed).toBe(false);
    const again = await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {}).expect(200);
    expect(again.body.replayed).toBe(true);
    expect(again.body.restructures[0].coreReference).toBe(first.body.restructures[0].coreReference);
    expect(await h.count('sim_core_servicing', 'loan_no = $1', [CELSO])).toBe(1);
    expect(await h.count('collection_activities', `action = 'RESTRUCTURE_BOOKED'`)).toBe(1);
  });

  it('Core timeout then retry', async () => {
    await proposed(CELSO);
    await h.simulate('core_servicing', 'timeout');
    const r = await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {});
    expect(r.status).toBe(503);
    expect(r.body).toMatchObject({ code: 'EXTERNAL_SERVICE_UNAVAILABLE', retryable: true });
    expect((await detail(CELSO)).restructures[0].status).toBe('PROPOSED');
    const [core] = await h.ds.query(`SELECT core_reference FROM sim_core_servicing WHERE loan_no = $1`, [CELSO]);

    await h.simulate('core_servicing', 'normal');
    const ok = await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {});
    expect(ok.status).toBe(200);
    expect(ok.body.restructures[0]).toMatchObject({ status: 'BOOKED', coreReference: core.core_reference });
    expect(ok.body.activities.at(-1)).toMatchObject({ action: 'RESTRUCTURE_BOOKED', details: { recoveredExistingCoreBooking: true } });
    expect(await h.count('sim_core_servicing', 'loan_no = $1', [CELSO])).toBe(1);
    expect(await actions(CELSO)).toContain('RESTRUCTURE_BOOKING_FAILED');
  });

  it('code review fix: after a timeout and retry, history keeps the proposed balance next to the balance booked', async () => {
    await proposed(CELSO); // proposed at PHP 312,400
    await h.ds.query(`UPDATE collection_accounts SET outstanding_centavos = $1 WHERE loan_no = $2`, [pesos(315_000), CELSO]);
    await h.simulate('core_servicing', 'timeout');
    await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {}).expect(503); // core booked PHP 315,000
    await h.simulate('core_servicing', 'normal');
    const ok = await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {}).expect(200);
    const approved = (ok.body.activities as Activity[]).find((x) => x.action === 'RESTRUCTURE_APPROVED')!;
    expect(approved.details).toMatchObject({ outstandingCentavos: pesos(315_000), proposedOutstandingCentavos: pesos(312_400) });
  });

  it('code review fix: terms sent to core cannot be rejected; the retried approval finishes the one booking', async () => {
    await proposed(CELSO);
    await h.simulate('core_servicing', 'timeout');
    await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {}).expect(503);
    await h.simulate('core_servicing', 'normal');
    const rej = await h.as('rina', 'post', `${acct(CELSO)}/restructure/reject`, { note: 'Changed my mind after the timeout' });
    expect(rej.status).toBe(409);
    expect(rej.body.code).toBe('BOOKING_ALREADY_SENT');
    expect((await detail(CELSO)).restructures[0].status).toBe('PROPOSED');
    const ok = await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {}).expect(200);
    expect(ok.body.restructures[0].status).toBe('BOOKED');
    expect(await h.count('sim_core_servicing', 'loan_no = $1', [CELSO])).toBe(1);
  });

  it('code review fix: a feed change between a core timeout and the retry keeps the restructured balance core booked', async () => {
    await proposed(CELSO);
    await h.simulate('core_servicing', 'timeout');
    await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {}).expect(503);
    await h.ds.query(`UPDATE collection_accounts SET outstanding_centavos = $1 WHERE loan_no = $2`, [pesos(320_000), CELSO]);
    await h.simulate('core_servicing', 'normal');
    const ok = await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {}).expect(200);
    expect(ok.body.restructures[0]).toMatchObject({ status: 'BOOKED', outstandingCentavos: pesos(312_400) });
    expect(await h.count('sim_core_servicing', 'loan_no = $1', [CELSO])).toBe(1);
  });
});

describe('Write-off and recovery with maker-checker', () => {
  beforeEach(() => runFeed());

  it('Write-off approved', async () => {
    await recommend(ARNEL).expect(200);
    const ok = await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {});
    expect(ok.status).toBe(200);
    expect(ok.body.account.status).toBe('WRITTEN_OFF');
    expect(ok.body.writeOffs[0]).toMatchObject({ status: 'WRITTEN_OFF', amountCentavos: pesos(46_300), decidedByName: 'Rina Aquino' });

    const body = { amountCentavos: pesos(5_000), idempotencyKey: key('rec') };
    await h.as('jun', 'post', `${acct(ARNEL)}/recoveries`, body).expect(200);
    const again = await h.as('jun', 'post', `${acct(ARNEL)}/recoveries`, body);
    expect(again.status).toBe(200);
    expect(again.body.recoveries).toHaveLength(1);
    expect(await h.count('recoveries')).toBe(1);
    expect(await h.count('collection_activities', `action = 'RECOVERY_RECORDED'`)).toBe(1);
  });

  it('Not eligible', async () => {
    const r = await recommend(TERESA);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('WRITE_OFF_NOT_ELIGIBLE');
    expect(await h.count('write_offs')).toBe(0);
  });

  it('Justification too short', async () => {
    const r = await h.as('jun', 'post', `${acct(ARNEL)}/write-off/recommend`, { justification: 'bad debt' });
    expect(r.status).toBe(400);
    expect(await h.count('write_offs')).toBe(0);
  });

  it('Recovery before write-off', async () => {
    const r = await h.as('jun', 'post', `${acct(ARNEL)}/recoveries`, { amountCentavos: pesos(1_000), idempotencyKey: key('rec') });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('INVALID_STATE');
    expect(await h.count('recoveries')).toBe(0);
  });

  it('Recovery above the unrecovered balance', async () => {
    await recommend(ARNEL).expect(200);
    await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(200);
    await h.as('jun', 'post', `${acct(ARNEL)}/recoveries`, { amountCentavos: pesos(5_000), idempotencyKey: key('rec') }).expect(200);
    const r = await h.as('jun', 'post', `${acct(ARNEL)}/recoveries`, { amountCentavos: pesos(50_000), idempotencyKey: key('rec') });
    expect(r.status).toBe(400);
    expect(await h.count('recoveries')).toBe(1);
  });

  it('Collector approves a write-off', async () => {
    await recommend(ARNEL).expect(200);
    expect((await h.as('jun', 'post', `${acct(ARNEL)}/write-off/approve`, {})).status).toBe(403);
    expect((await detail(ARNEL)).writeOffs[0].status).toBe('RECOMMENDED');
    expect(await h.count('sim_core_servicing')).toBe(0);
  });

  it('Write-off above authority', async () => {
    await recommend(RODEL).expect(200);
    const r = await h.as('miguel', 'post', `${acct(RODEL)}/write-off/approve`, {});
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('AUTHORITY_LIMIT_EXCEEDED');
    const d = await detail(RODEL);
    expect(d.activities.map((a: Activity) => a.action)).toContain('WRITE_OFF_APPROVAL_BLOCKED_AUTHORITY');
    expect(d.writeOffs[0]).toMatchObject({ status: 'RECOMMENDED', amountCentavos: pesos(186_500) });
  });
});

describe('Write-off booked once in core servicing', () => {
  beforeEach(() => runFeed());

  it('Write-off approve sent twice', async () => {
    await recommend(ARNEL).expect(200);
    const first = await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(200);
    const again = await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(200);
    expect(again.body.replayed).toBe(true);
    expect(again.body.writeOffs[0].coreReference).toBe(first.body.writeOffs[0].coreReference);
    expect(await h.count('sim_core_servicing', `kind = 'WRITE_OFF'`)).toBe(1);
  });

  it('Core outage on write-off', async () => {
    await recommend(ARNEL).expect(200);
    await h.simulate('core_servicing', 'outage');
    const r = await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {});
    expect(r.status).toBe(503);
    await h.simulate('core_servicing', 'normal');
    const d = await detail(ARNEL);
    expect(d.activities.map((a: Activity) => a.action)).toContain('WRITE_OFF_BOOKING_FAILED');
    expect(d.writeOffs[0].status).toBe('RECOMMENDED');
    expect(d.account.status).toBe('DELINQUENT');
    expect(await h.count('sim_core_servicing')).toBe(0);
  });

  it('code review fix: after a timeout and retry, history keeps the recommended amount next to the amount booked', async () => {
    await recommend(ARNEL).expect(200); // recommended at PHP 46,300
    await h.ds.query(`UPDATE collection_accounts SET outstanding_centavos = $1 WHERE loan_no = $2`, [pesos(47_000), ARNEL]);
    await h.simulate('core_servicing', 'timeout');
    await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(503); // core booked PHP 47,000
    await h.simulate('core_servicing', 'normal');
    const ok = await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(200);
    const approved = (ok.body.activities as Activity[]).find((x) => x.action === 'WRITE_OFF_APPROVED')!;
    expect(approved.details).toMatchObject({ amountCentavos: pesos(47_000), recommendedAmountCentavos: pesos(46_300) });
  });

  it('code review fix: a write-off sent to core cannot be rejected; the retried approval finishes the one booking', async () => {
    await recommend(ARNEL).expect(200);
    await h.simulate('core_servicing', 'timeout');
    await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(503);
    await h.simulate('core_servicing', 'normal');
    const rej = await h.as('rina', 'post', `${acct(ARNEL)}/write-off/reject`, { note: 'Changed my mind after the timeout' });
    expect(rej.status).toBe(409);
    expect(rej.body.code).toBe('BOOKING_ALREADY_SENT');
    expect((await detail(ARNEL)).writeOffs[0].status).toBe('RECOMMENDED');
    const ok = await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(200);
    expect(ok.body.writeOffs[0].status).toBe('WRITTEN_OFF');
    expect(await h.count('sim_core_servicing', 'loan_no = $1', [ARNEL])).toBe(1);
  });

  it('after any failed core call, even an outage, the write-off can no longer be rejected (lending cannot know whether core booked it)', async () => {
    await recommend(ARNEL).expect(200);
    await h.simulate('core_servicing', 'outage');
    await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(503);
    await h.simulate('core_servicing', 'normal');
    const rej = await h.as('rina', 'post', `${acct(ARNEL)}/write-off/reject`, { note: 'Not after an outage' });
    expect(rej.status).toBe(409);
    expect(rej.body.code).toBe('BOOKING_ALREADY_SENT');
  });

  it('code review fix: a feed change between a core timeout and the retry keeps the amount core already booked', async () => {
    await recommend(ARNEL).expect(200);
    await h.simulate('core_servicing', 'timeout');
    await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(503);
    // The feed moves the balance while the booking response is lost (stands in for the next day's feed).
    await h.ds.query(`UPDATE collection_accounts SET outstanding_centavos = $1 WHERE loan_no = $2`, [pesos(47_000), ARNEL]);
    await h.simulate('core_servicing', 'normal');
    const ok = await h.as('rina', 'post', `${acct(ARNEL)}/write-off/approve`, {}).expect(200);
    const [core] = await h.ds.query(`SELECT (payload->>'amountCentavos')::bigint AS amount FROM sim_core_servicing WHERE loan_no = $1`, [ARNEL]);
    expect(Number(core.amount)).toBe(pesos(46_300));
    expect(ok.body.writeOffs[0]).toMatchObject({ status: 'WRITTEN_OFF', amountCentavos: pesos(46_300) });
    expect(await h.count('sim_core_servicing', 'loan_no = $1', [ARNEL])).toBe(1);
  });
});

describe('Every collections step is logged', () => {
  beforeEach(() => runFeed());

  it('Restructure history', async () => {
    await proposed(CELSO);
    await h.as('rina', 'post', `${acct(CELSO)}/restructure/approve`, {}).expect(200);
    const acts = ((await detail(CELSO)).activities as Activity[]).filter((a) => a.action.startsWith('RESTRUCTURE_'));
    expect(acts.map((a) => [a.action, a.actorName])).toEqual([
      ['RESTRUCTURE_REQUESTED', 'Jun Ramos'],
      ['RESTRUCTURE_PROPOSED', 'Jun Ramos'],
      ['RESTRUCTURE_APPROVED', 'Rina Aquino'],
      ['RESTRUCTURE_BOOKED', 'Rina Aquino'],
    ]);
  });
});

describe('Collections role boundaries', () => {
  beforeEach(() => runFeed());

  it('Loan officer on collections', async () => {
    expect((await h.as('paolo', 'get', '/collections/queue')).status).toBe(403);
    // Officers, branch officers and loan operations are refused on every collections endpoint.
    for (const who of ['paolo', 'grace', 'marco', 'ella'] as const) {
      expect((await h.as(who, 'get', '/collections/overview')).status).toBe(403);
      expect((await h.as(who, 'get', acct(TERESA))).status).toBe(403);
      expect((await h.as(who, 'post', '/collections/feed/run')).status).toBe(403);
      expect((await h.as(who, 'post', `${acct(TERESA)}/calls`, { outcome: 'NO_ANSWER' })).status).toBe(403);
    }
    // Collections sees no applications.
    await h.submitted('CUST-001', 150_000, 24);
    expect((await h.as('jun', 'get', '/applications').expect(200)).body).toEqual([]);
  });

  it('Collector approves', async () => {
    await proposed(TERESA);
    expect((await h.as('jun', 'post', `${acct(TERESA)}/restructure/approve`, {})).status).toBe(403);
    expect((await detail(TERESA)).restructures[0].status).toBe('PROPOSED');
    // Approvers view and decide only.
    expect((await h.as('rina', 'get', acct(TERESA))).status).toBe(200);
    expect((await h.as('rina', 'post', `${acct(TERESA)}/calls`, { outcome: 'NO_ANSWER' })).status).toBe(403);
  });
});

describe('Collections demo clock', () => {
  it('Jun sets a Sunday', async () => {
    await runFeed();
    const set = await setClock(SUNDAY);
    expect(set.status).toBe(200);
    expect(set.body.simulatedAt).toBe(new Date(SUNDAY).toISOString());
    expect((await h.as('jun', 'post', `${acct(TERESA)}/calls`, { outcome: 'NO_ANSWER' })).status).toBe(422);
    const [log] = await h.ds.query(`SELECT actor_name, details FROM config_activities WHERE action = 'DEMO_CLOCK_SET' ORDER BY created_at DESC LIMIT 1`);
    expect(log).toMatchObject({ actor_name: 'Jun Ramos', details: { after: new Date(SUNDAY).toISOString() } });

    // A personal loan submitted meanwhile uses the real time.
    const before = Date.now();
    const { id } = await h.submitted('CUST-001', 150_000, 24);
    const [app] = await h.ds.query(`SELECT submitted_at FROM applications WHERE id = $1`, [id]);
    expect(new Date(app.submitted_at).getTime()).toBeGreaterThanOrEqual(before - 5_000);

    // Clearing goes back to real time and is logged too.
    expect((await setClock(null).expect(200)).body.simulatedAt).toBeNull();
    expect(await h.count('config_activities', `action = 'DEMO_CLOCK_CLEARED'`)).toBe(1);
  });

  it('Demo controls off', async () => {
    const prior = process.env.DEMO_CONTROLS;
    process.env.DEMO_CONTROLS = 'off';
    try {
      const r = await setClock(SUNDAY);
      expect(r.status).toBe(403);
      expect(r.body.code).toBe('DEMO_CONTROL_DISABLED');
    } finally {
      if (prior === undefined) delete process.env.DEMO_CONTROLS;
      else process.env.DEMO_CONTROLS = prior;
    }
  });

  it('Approver sets the clock', async () => {
    const r = await h.as('rina', 'put', '/collections/clock', { at: SUNDAY });
    expect(r.status).toBe(403);
    expect(await h.count('config_activities', `action = 'DEMO_CLOCK_SET' AND actor_name = 'Rina Aquino'`)).toBe(0);
  });
});
