import { createHash } from 'crypto';
import { EntityManager } from 'typeorm';
import { formatPhp } from '@whitebank/shared';
import { QuoteResponse } from '@whitebank/contracts';
import { CaseDocument, DocumentSource } from './case-document.entity';

export const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

/** Stores one document; a kind already on the case is kept as it is (repeat calls are harmless). */
export async function storeDocument(m: EntityManager, d: { applicationId: string; kind: string; title: string; source: DocumentSource; content: string; signatureRef?: string | null }) {
  await m.createQueryBuilder().insert().into(CaseDocument)
    .values({ ...d, sha256: sha256(d.content), signatureRef: d.signatureRef ?? null })
    .orIgnore().execute();
}

/** The three documents the borrower signs (PRD F1): text rendered from the approved terms and core's disclosure. */
export function loanDocuments(p: { ref: string; borrower: string; bank: string; q: QuoteResponse; firstDue: string }) {
  // A secured loan is priced at an annual rate on an amortizing schedule (ADR-001 R3a); it sends a monthly rate of 0.
  const rate = p.q.annualRateBp != null
    ? `${(p.q.annualRateBp / 100).toFixed(2)}% a year (amortizing)`
    : `${(p.q.rateBpMonthly / 100).toFixed(2)}% a month (add-on)`;
  const terms = `${formatPhp(p.q.principalCentavos)} over ${p.q.tenorMonths} months at ${rate}`;
  return [
    { kind: 'LOAN_AGREEMENT', title: 'Loan agreement', content: `LOAN AGREEMENT ${p.ref}\nLender: ${p.bank}\nBorrower: ${p.borrower}\nLoan: ${terms}\nRegular installment: ${formatPhp(p.q.regularInstallmentCentavos)}, last installment ${formatPhp(p.q.lastInstallmentCentavos)}\nFirst due date: ${p.firstDue}\nSynthetic document for the WhiteBank Lending demo.` },
    { kind: 'DISCLOSURE_STATEMENT', title: 'Disclosure statement', content: `DISCLOSURE STATEMENT ${p.ref}\nAmount financed: ${formatPhp(p.q.principalCentavos)}\nTotal interest: ${formatPhp(p.q.totalInterestCentavos)}\nTotal payable: ${formatPhp(p.q.totalRepayableCentavos)}\nEffective rate (indicative): ${p.q.effectiveRatePctMonthly}% a month\nFigures calculated by core banking (simulated).` },
    { kind: 'PROMISSORY_NOTE', title: 'Promissory note', content: `PROMISSORY NOTE ${p.ref}\nI, ${p.borrower}, promise to pay ${p.bank} ${formatPhp(p.q.totalRepayableCentavos)} in ${p.q.tenorMonths} monthly installments.\nSynthetic document for the WhiteBank Lending demo.` },
  ];
}
