import { Harness } from './helpers';

/** Spec case-list-search, requirement "Case list API accepts a search term" (revamp-ui D13). */
const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const names = (body: { applicant: { fullName: string } }[]) => body.map((a) => a.applicant.fullName);

describe('GET /applications?q=', () => {
  it('spec case-list-search "Search by applicant name": matches the name, ignoring case', async () => {
    await h.draft('CUST-001', 100_000, 12); // Maria Villanueva Santos
    await h.draft('CUST-002', 100_000, 12); // Joel Mercado Reyes
    const r = await h.as('paolo', 'get', '/applications?q=SANTOS').expect(200);
    expect(names(r.body)).toEqual(['Maria Santos']);
    // The middle name is searched too.
    expect(names((await h.as('paolo', 'get', '/applications?q=mercado').expect(200)).body)).toEqual(['Joel Reyes']);
  });

  it('spec case-list-search "Search by application number": matches the number, ignoring case', async () => {
    const { ref } = (await h.as('paolo', 'get', `/applications/${await h.draft('CUST-001', 100_000, 12)}`)).body.application;
    await h.draft('CUST-002', 100_000, 12);
    const r = await h.as('paolo', 'get', `/applications?q=${encodeURIComponent(ref.toLowerCase())}`).expect(200);
    expect(r.body.map((a: { ref: string }) => a.ref)).toEqual([ref]);
  });

  it('spec case-list-search "Search never widens what a role sees": an approver finds no draft by name', async () => {
    await h.draft('CUST-001', 100_000, 12);
    expect((await h.as('paolo', 'get', '/applications?q=santos').expect(200)).body).toHaveLength(1);
    expect((await h.as('rina', 'get', '/applications?q=santos').expect(200)).body).toHaveLength(0);
    expect((await h.as('marco', 'get', '/applications?q=santos').expect(200)).body).toHaveLength(0);
  });

  it('spec case-list-search "Search term too long": 101 characters is a field error on q', async () => {
    const r = await h.as('paolo', 'get', `/applications?q=${'a'.repeat(101)}`);
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION_FAILED');
    expect(r.body.errors.map((e: { field: string }) => e.field)).toContain('q');
    expect((await h.as('paolo', 'get', `/applications?q=${'a'.repeat(100)}`)).status).toBe(200);
  });

  it('spec case-list-search "Blank search term": spaces behave as no search', async () => {
    await h.draft('CUST-001', 100_000, 12);
    await h.draft('CUST-002', 100_000, 12);
    const all = (await h.as('paolo', 'get', '/applications').expect(200)).body;
    const blank = (await h.as('paolo', 'get', '/applications?q=%20%20').expect(200)).body;
    expect(blank).toHaveLength(all.length);
  });

  it('treats % and _ as plain text, not wildcards', async () => {
    await h.draft('CUST-001', 100_000, 12);
    expect((await h.as('paolo', 'get', '/applications?q=%25').expect(200)).body).toHaveLength(0);
    expect((await h.as('paolo', 'get', '/applications?q=_').expect(200)).body).toHaveLength(0);
  });
});
