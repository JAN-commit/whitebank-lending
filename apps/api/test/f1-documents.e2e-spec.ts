import { Harness } from './helpers';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

describe('F1 case document repository', () => {
  it('stores the signed loan documents with their hash when the borrower accepts', async () => {
    const id = await h.readyForBooking('CUST-001', 150_000, 24);
    const d = (await h.as('marco', 'get', `/applications/${id}`)).body;
    expect(d.documents.map((x: { kind: string }) => x.kind)).toEqual(['LOAN_AGREEMENT', 'DISCLOSURE_STATEMENT', 'PROMISSORY_NOTE']);
    expect(d.documents[0]).toMatchObject({ source: 'GENERATED', signatureRef: expect.stringMatching(/^ESIG-SIM-/), sha256: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(d.documents[0].content).toBeUndefined(); // list has no content
    const doc = await h.as('marco', 'get', `/applications/${id}/documents/${d.documents[1].id}`);
    expect(doc.body).toMatchObject({ title: 'Disclosure statement', intact: true });
    expect(doc.body.content).toContain('Total payable: ₱193,200.00');
  });

  it('documents cannot be changed once stored', async () => {
    const id = await h.readyForBooking('CUST-001', 150_000, 24);
    await expect(h.ds.query(`UPDATE case_documents SET content = 'tampered' WHERE application_id = $1`, [id])).rejects.toThrow(/immutable/);
  });

  it('documents cannot be deleted either', async () => {
    const id = await h.readyForBooking('CUST-001', 150_000, 24);
    await expect(h.ds.query(`DELETE FROM case_documents WHERE application_id = $1`, [id])).rejects.toThrow(/immutable/);
  });

  it('borrower uploads for an information request also land in the repository', async () => {
    const { id } = await h.submitted('CUST-002', 200_000, 36);
    await h.as('paolo', 'post', `/applications/${id}/info-request`, { documents: ['BANK_STATEMENTS_3M'], message: 'Please upload statements' }).expect(200);
    const up = await h.as('paolo', 'post', `/applications/${id}/simulate-borrower-upload`);
    expect(up.body.documents).toHaveLength(1);
    expect(up.body.documents[0]).toMatchObject({ source: 'BORROWER_UPLOAD', title: 'Bank statements, last 3 months' });
  });
});
