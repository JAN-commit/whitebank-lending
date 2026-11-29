import { Harness } from './helpers';

/** Spec credit-decision "KYC and AML screening" (change add-kyc-aml-screening). */
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

type Detail = { application: { status: string }; latestDecision: { id: string; inputs: { kyc: unknown; kycError: string | null }; result: { reasons: { code: string }[]; ruleResults: { id: string; status: string }[] } } };
const reasons = (d: Detail) => d.latestDecision.result.reasons.map((r) => r.code);
const rule = (d: Detail, id: string) => d.latestDecision.result.ruleResults.find((r) => r.id === id)?.status;

describe('KYC and AML screening', () => {
  it('Sanctions match from screening declines, with the provider and reference in the inputs', async () => {
    const { detail } = await h.submitted('CUST-004', 50_000, 12);
    expect(detail.application.status).toBe('DECLINED');
    expect(reasons(detail)).toEqual(['KO_SANCTIONS']);
    expect(detail.latestDecision.inputs.kyc).toEqual({ provider: 'SIMULATED-KYC-AML', reference: 'SIMK-CUST-004', identityVerified: true, sanctionsMatch: true });
  });

  it('Screening outage goes to manual review, then retry decides', async () => {
    await h.simulate('kyc_aml', 'outage');
    const { id, detail } = await h.submitted('CUST-001', 150_000, 24);
    expect(detail.application.status).toBe('PENDING_MANUAL_REVIEW');
    expect(reasons(detail)).toEqual(['RF_KYC_UNAVAILABLE']);
    expect(rule(detail, 'KO_SANCTIONS')).toBe('NOT_RUN');
    expect(detail.latestDecision.inputs).toMatchObject({ kyc: null, kycError: 'outage' });
    const first = detail.latestDecision.id;
    await h.simulate('kyc_aml', 'normal');
    const retried = (await h.as('paolo', 'post', `/applications/${id}/retry-decision`)).body;
    expect(retried.application.status).toBe('APPROVED');
    expect(retried.decisions).toHaveLength(2);
    expect(retried.decisions[0]).toMatchObject({ id: first, outcome: 'PENDING_MANUAL_REVIEW' });
  });

  it('Screening timeout behaves like an outage', async () => {
    await h.simulate('kyc_aml', 'timeout');
    const { detail } = await h.submitted('CUST-001', 150_000, 24);
    expect(detail.application.status).toBe('PENDING_MANUAL_REVIEW');
    expect(reasons(detail)).toEqual(['RF_KYC_UNAVAILABLE']);
  });

  it('Knockout still declines during a screening outage', async () => {
    await h.simulate('kyc_aml', 'outage');
    const { detail } = await h.submitted('CUST-005', 80_000, 12);
    expect(detail.application.status).toBe('DECLINED');
    expect(reasons(detail)).toEqual(['KO_AGE']);
  });

  it('Screening and bureau both unavailable: both reasons, screening first', async () => {
    await h.simulate('kyc_aml', 'outage');
    await h.simulate('credit_bureau', 'outage');
    const { detail } = await h.submitted('CUST-001', 150_000, 24);
    expect(detail.application.status).toBe('PENDING_MANUAL_REVIEW');
    expect(reasons(detail)).toEqual(['RF_KYC_UNAVAILABLE', 'RF_BUREAU_UNAVAILABLE']);
  });

  it('Identity not verified refers (Mark Dela Cruz under a ref the screening service does not know)', async () => {
    await h.ds.query(`UPDATE applicants SET ref = 'CUST-900' WHERE ref = 'CUST-013'`); // reset re-seeds CUST-013 and removes CUST-900
    const { detail } = await h.submitted('CUST-013', 60_000, 12);
    expect(detail.application.status).toBe('REFERRED');
    expect(reasons(detail)).toContain('RF_KYC_IDENTITY');
  });

  it('Sanctions match during a bureau outage still declines on the screening result', async () => {
    await h.simulate('credit_bureau', 'outage');
    const { detail } = await h.submitted('CUST-004', 50_000, 12);
    expect(detail.application.status).toBe('DECLINED');
    expect(reasons(detail)).toEqual(['KO_SANCTIONS']);
  });

  it('spec credit-decision "Replay outside the user\'s queue": an approver gets 403 before the case is recommended', async () => {
    const { detail } = await h.submitted('CUST-002', 200_000, 36);
    expect((await h.as('rina', 'get', `/decisions/${detail.latestDecision.id}/replay`)).status).toBe(403);
  });
});
