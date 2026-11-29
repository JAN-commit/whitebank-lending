import { pesos } from '@whitebank/shared';
import { ALL_CONSENTS, Harness } from './helpers';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

describe('branch officer (prototype role: Grace Lim, Quezon Avenue branch)', () => {
  it('captures and submits an application; the decision runs as usual', async () => {
    const created = await h.as('grace', 'post', '/applications', {
      applicantId: h.applicantId('CUST-001'), productId: h.productId, requestedAmountCentavos: pesos(150_000), requestedTenorMonths: 24, purpose: 'Home improvement', ...ALL_CONSENTS,
    });
    expect(created.status).toBe(201);
    expect(created.body.channel).toBe('BRANCH');
    const submitted = await h.as('grace', 'post', `/applications/${created.body.id}/submit`);
    expect(submitted.status).toBe(200);
    expect(submitted.body.application.status).toBe('APPROVED');
    expect(submitted.body.activities.find((a: { action: string }) => a.action === 'APPLICATION_SUBMITTED')).toMatchObject({ actorName: 'Grace Lim', actorRole: 'BRANCH_OFFICER' });
  });

  it('sees all applications but cannot review, recommend, retry a decision or record acceptance', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36); // REFERRED
    expect((await h.as('grace', 'get', `/applications/${id}`)).status).toBe(200);
    expect((await h.as('grace', 'get', '/applications')).body).toHaveLength(1);
    const rec = await h.as('grace', 'post', `/applications/${id}/recommendation`, { action: 'APPROVE', amountCentavos: pesos(100_000), tenorMonths: 36 });
    expect(rec.status).toBe(403);
    expect(rec.body.detail).toContain('branch officer');
    expect((await h.as('grace', 'post', `/applications/${id}/retry-decision`)).status).toBe(403);
    const approved = await h.submitted('CUST-001', 150_000, 24);
    expect((await h.as('grace', 'post', `/applications/${approved.id}/acceptance`)).status).toBe(403);
  });
});

describe('SLA timer per status', () => {
  it('lists each open case with time left in its current status; drafts and closed cases have none', async () => {
    const draft = await h.draft('CUST-010', 90_000, 18);
    const referred = await h.submitted('CUST-002', 200_000, 36);
    const declined = await h.submitted('CUST-004', 50_000, 12);
    const list = (await h.as('paolo', 'get', '/applications')).body as { id: string; sla: { targetHours: number; hoursLeft: number; state: string } | null; createdByName: string }[];
    const by = (id: string) => list.find((a) => a.id === id)!;
    expect(by(draft).sla).toBeNull();
    expect(by(declined.id).sla).toBeNull();
    expect(by(referred.id).sla).toMatchObject({ version: 'SLA-1', targetHours: 8, state: 'OK' });
    expect(by(referred.id).sla!.hoursLeft).toBeGreaterThanOrEqual(7);
    expect(by(referred.id).createdByName).toBe('Paolo Tan');
  });

  it('restarts the timer when the status changes and reports breaches', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    await h.ds.query(`UPDATE applications SET status_changed_at = now() - interval '9 hours' WHERE id = $1`, [id]);
    expect((await h.as('paolo', 'get', `/applications/${id}`)).body.application.sla).toMatchObject({ state: 'BREACHED', hoursLeft: -1 });
    const rec = await h.as('paolo', 'post', `/applications/${id}/recommendation`, { action: 'COUNTER_OFFER', amountCentavos: pesos(100_000), tenorMonths: 36 });
    expect(rec.body.application.status).toBe('RECOMMENDED');
    expect(rec.body.application.sla).toMatchObject({ targetHours: 4, state: 'OK' });
  });
});

