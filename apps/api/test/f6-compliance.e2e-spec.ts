import { pesos } from '@whitebank/shared';
import { ALL_CONSENTS, Harness, Who } from './helpers';

/** Spec compliance-escalation (PRD F6). Ramon Cruz (CUST-004) has a sanctions match; Ben Ocampo (CUST-005) is over 65. */
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

type Act = { action: string; actorRole: string; fromStatus: string | null; toStatus: string | null; details: Record<string, unknown> };
type Esc = { id: string; applicationId: string; matchSummary: string; status: string; exportReference: string | null; reviewedByName: string | null; reviewNote: string | null };
const acts = (d: { activities: Act[] }, action: string) => d.activities.filter((a) => a.action === action);
const reasons = (d: { latestDecision: { result: { reasons: { code: string }[] } } }) => d.latestDecision.result.reasons.map((r) => r.code);
const escalations = async () => (await h.as('diane', 'get', '/compliance/aml-escalations').expect(200)).body as Esc[];
const NOTE = 'Reviewed, true match';

describe('Sanctions decline opens one AML escalation', () => {
  it('Sanctions match escalates (F6)', async () => {
    const { id, detail } = await h.submitted('CUST-004', 50_000, 12);
    expect(detail.application.status).toBe('DECLINED');
    expect(reasons(detail)).toEqual(['KO_SANCTIONS']);
    const list = await escalations();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ applicationId: id, status: 'OPEN', exportReference: null });
    // Code review fix: Compliance reads plain words, never the raw reason code.
    expect(list[0].matchSummary).toMatch(/^Sanctions match at KYC and AML screening/);
    expect(list[0].matchSummary).not.toContain('KO_SANCTIONS');
    expect(await h.count('aml_escalations', 'application_id = $1', [id])).toBe(1);
    const escalated = acts(detail, 'AML_ESCALATED');
    expect(escalated).toHaveLength(1);
    expect(escalated[0]).toMatchObject({ actorRole: 'SYSTEM', details: { escalationId: list[0].id } });
    // Reason codes and the screening reference only; never the applicant's name.
    expect(JSON.stringify(escalated[0].details)).not.toContain('Ramon');
  });

  it('Age decline does not escalate', async () => {
    const { detail } = await h.submitted('CUST-005', 80_000, 12);
    expect(detail.application.status).toBe('DECLINED');
    expect(reasons(detail)).toEqual(['KO_AGE']);
    expect(acts(detail, 'AML_ESCALATED')).toHaveLength(0);
    expect(await escalations()).toHaveLength(0);
  });
});

describe('Plain decline notice to the borrower', () => {
  it('Sanctions decline notice hides the reason', async () => {
    const { id } = await h.submitted('CUST-004', 50_000, 12);
    const history = (await h.as('diane', 'get', `/applications/${id}`).expect(200)).body;
    const notices = acts(history, 'BORROWER_NOTIFIED');
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ actorRole: 'SYSTEM', details: { kind: 'DECLINE_NOTICE' } });
    const message = notices[0].details.message as string;
    expect(message).toContain('unable to approve');
    expect(message).not.toMatch(/sanction|watchlist|score/i);
    expect(message).not.toContain('KO_');
  });

  it('Age decline notice states the range', async () => {
    const { detail } = await h.submitted('CUST-005', 80_000, 12);
    const notices = acts(detail, 'BORROWER_NOTIFIED');
    expect(notices).toHaveLength(1);
    expect(notices[0].details.message).toContain('aged 21 to 65');
  });

  it('an approved case gets no decline notice', async () => {
    const { detail } = await h.submitted('CUST-001', 150_000, 24);
    expect(detail.application.status).toBe('APPROVED');
    expect(acts(detail, 'BORROWER_NOTIFIED')).toHaveLength(0);
  });
});

describe('Compliance reviews and exports an escalation', () => {
  it('Diane exports an escalation', async () => {
    const { id } = await h.submitted('CUST-004', 50_000, 12);
    const [e] = await escalations();
    const r = await h.as('diane', 'post', `/compliance/aml-escalations/${e.id}/export`, { note: NOTE });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: 'EXPORTED', reviewNote: NOTE, exportReference: expect.stringMatching(/^AML-SIM-[0-9A-F]{8}$/) });
    expect(r.body.reviewedAt).toEqual(expect.any(String));
    const [after] = await escalations();
    expect(after).toMatchObject({ status: 'EXPORTED', reviewedByName: 'Diane Yu', exportReference: r.body.exportReference });
    const detail = (await h.as('diane', 'get', `/applications/${id}`)).body;
    const logged = acts(detail, 'AML_REVIEWED_EXPORTED');
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ actorRole: 'COMPLIANCE', details: { exportReference: r.body.exportReference, note: NOTE } });
  });

  it('Export twice', async () => {
    await h.submitted('CUST-004', 50_000, 12);
    const [e] = await escalations();
    await h.as('diane', 'post', `/compliance/aml-escalations/${e.id}/export`, { note: NOTE }).expect(200);
    const again = await h.as('diane', 'post', `/compliance/aml-escalations/${e.id}/export`, { note: NOTE });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('INVALID_STATE');
  });

  it('Note too short', async () => {
    await h.submitted('CUST-004', 50_000, 12);
    const [e] = await escalations();
    const r = await h.as('diane', 'post', `/compliance/aml-escalations/${e.id}/export`, { note: 'ok' });
    expect(r.status).toBe(400);
    expect(r.body.errors.map((x: { field: string }) => x.field)).toContain('note');
    expect((await escalations())[0].status).toBe('OPEN');
  });

  it('Other roles cannot see escalations', async () => {
    await h.submitted('CUST-004', 50_000, 12);
    const [e] = await escalations();
    for (const who of ['paolo', 'rina', 'marco'] as Who[]) {
      expect((await h.as(who, 'get', '/compliance/aml-escalations')).status).toBe(403);
      expect((await h.as(who, 'post', `/compliance/aml-escalations/${e.id}/export`, { note: NOTE })).status).toBe(403);
    }
    expect((await escalations())[0].status).toBe('OPEN');
  });

  it('open escalations come first, then the newest', async () => {
    await h.submitted('CUST-004', 50_000, 12);
    const [first] = await escalations();
    await h.as('diane', 'post', `/compliance/aml-escalations/${first.id}/export`, { note: NOTE }).expect(200);
    // A second sanctions case: Ramon under a new application after the first was declined.
    await h.submitted('CUST-004', 40_000, 12);
    const list = await escalations();
    expect(list.map((x) => x.status)).toEqual(['OPEN', 'EXPORTED']);
  });
});

describe('AML export fails safely', () => {
  it('AML service outage then retry', async () => {
    await h.submitted('CUST-004', 50_000, 12);
    const [e] = await escalations();
    await h.simulate('kyc_aml', 'outage');
    const down = await h.as('diane', 'post', `/compliance/aml-escalations/${e.id}/export`, { note: NOTE });
    expect(down.status).toBe(503);
    expect(down.body.code).toBe('EXTERNAL_SERVICE_UNAVAILABLE');
    expect((await escalations())[0]).toMatchObject({ status: 'OPEN', exportReference: null });
    await h.simulate('kyc_aml', 'timeout');
    expect((await h.as('diane', 'post', `/compliance/aml-escalations/${e.id}/export`, { note: NOTE })).status).toBe(503);
    expect((await escalations())[0].status).toBe('OPEN');
    await h.simulate('kyc_aml', 'normal');
    const ok = await h.as('diane', 'post', `/compliance/aml-escalations/${e.id}/export`, { note: NOTE });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('EXPORTED');
    // The reference is derived from the escalation, so it is the same on every attempt.
    expect(ok.body.exportReference).toBe(`AML-SIM-${e.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`);
  });
});

describe('Compliance is read-only on cases and reads the audit log', () => {
  it('Compliance reads a case', async () => {
    const { id } = await h.submitted('CUST-004', 50_000, 12);
    const r = await h.as('diane', 'get', `/applications/${id}`);
    expect(r.status).toBe(200);
    expect(r.body.application.id).toBe(id);
    const list = await h.as('diane', 'get', '/applications');
    expect(list.status).toBe(200);
    expect(list.body.map((a: { id: string }) => a.id)).toContain(id);
  });

  it('Compliance cannot act on a case', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    const create = await h.as('diane', 'post', '/applications', {
      applicantId: h.applicantId('CUST-001'), productId: h.productId, requestedAmountCentavos: pesos(150_000), requestedTenorMonths: 24, purpose: 'Home improvement', ...ALL_CONSENTS,
    });
    expect(create.status).toBe(403);
    expect((await h.as('diane', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE' })).status).toBe(403);
    expect((await h.as('diane', 'post', `/applications/${id}/retry-decision`)).status).toBe(403);
    expect((await h.as('diane', 'get', `/applications/${id}`)).body.application.status).toBe('REFERRED');
  });

  it('Audit log for Compliance only', async () => {
    await h.submitted('CUST-002', 200_000, 36);
    await h.submitted('CUST-004', 50_000, 12);
    const audit = await h.as('diane', 'get', '/compliance/audit');
    expect(audit.status).toBe(200);
    const rows = audit.body as { createdAt: string; applicationRef: string; applicantName: string; actorName: string; action: string }[];
    expect(rows.length).toBe(await h.count('case_activities'));
    expect(rows.length).toBeLessThanOrEqual(300);
    expect(rows[0]).toMatchObject({ applicationRef: expect.stringMatching(/^APP-/), applicantName: expect.any(String), actorName: expect.any(String) });
    const times = rows.map((x) => new Date(x.createdAt).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(rows.some((x) => x.applicantName === 'Ramon Cruz' && x.action === 'AML_ESCALATED')).toBe(true);
    expect((await h.as('rina', 'get', '/compliance/audit')).status).toBe(403);
    for (const who of ['paolo', 'marco', 'celia', 'leo'] as Who[]) expect((await h.as(who, 'get', '/compliance/audit')).status).toBe(403);
  });
});
