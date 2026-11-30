import { Harness } from './helpers';

/** Spec simulator-control: every staff user reads the modes; only the tenant admin and the supervisor change them. */
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const modeOf = async (service: string) =>
  ((await h.as('paolo', 'get', '/simulators').expect(200)).body as { service: string; mode: string }[]).find((m) => m.service === service)?.mode;

describe('Only tenant admin and supervisor change a simulator', () => {
  it('Supervisor sets an outage', async () => {
    const r = await h.as('ella', 'put', '/simulators/credit_bureau', { mode: 'outage' });
    expect(r.status).toBe(200);
    expect(await modeOf('credit_bureau')).toBe('outage');
  });

  it('Tenant admin sets a timeout', async () => {
    expect(await modeOf('core_banking')).toBe('normal');
    const r = await h.as('leo', 'put', '/simulators/core_banking', { mode: 'timeout' });
    expect(r.status).toBe(200);
    expect(await modeOf('core_banking')).toBe('timeout');
  });

  it('Loan officer is refused', async () => {
    expect(await modeOf('credit_bureau')).toBe('normal');
    const r = await h.as('paolo', 'put', '/simulators/credit_bureau', { mode: 'outage' });
    expect(r.status).toBe(403);
    expect(await modeOf('credit_bureau')).toBe('normal');
    // Every other role without simulator control is refused the same way.
    for (const who of ['grace', 'rina', 'marco', 'diane', 'celia', 'jun'] as const) {
      expect((await h.as(who, 'put', '/simulators/credit_bureau', { mode: 'outage' })).status).toBe(403);
    }
    expect(await modeOf('credit_bureau')).toBe('normal');
  });

  it('No token', async () => {
    const r = await h.http().put('/api/simulators/credit_bureau').send({ mode: 'outage' });
    expect(r.status).toBe(401);
    expect(await modeOf('credit_bureau')).toBe('normal');
  });

  it('Unknown mode', async () => {
    const r = await h.as('ella', 'put', '/simulators/credit_bureau', { mode: 'broken' });
    expect(r.status).toBe(400);
    expect(await modeOf('credit_bureau')).toBe('normal');
  });

  it('every signed-in staff user reads the modes', async () => {
    for (const who of ['paolo', 'diane', 'celia', 'jun'] as const) expect((await h.as(who, 'get', '/simulators')).status).toBe(200);
  });
});
