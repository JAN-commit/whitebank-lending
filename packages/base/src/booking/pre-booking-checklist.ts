import { EntityManager } from 'typeorm';
import { Application } from '../applications/application.entity';
import { Approval } from '../applications/approval.entity';
import { CaseActivity } from '../applications/case-activity.entity';
import { Product } from '../catalog/product.entity';
import { DecisionRecord } from '../decision/decision-record.entity';
import { LoanAccount } from './loan-account.entity';
import { Collateral } from '../collateral/collateral.entity';
import { ltvPermille } from '../collateral/ltv';
import { formatPhp } from '@whitebank/shared';

/** Plain words for the consent channel, the same as the back office shows. */
const CONSENT_CHANNEL_TEXT: Record<string, string> = { BRANCH_ASSISTED: 'branch-assisted' };

export interface ChecklistItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

/**
 * LND-BKG-001 pre-booking checklist: conditions precedent before a loan may be booked. Evaluated on the server
 * when loan ops prepares a booking (all must pass) and shown on the case screen.
 */
export async function preBookingChecklist(m: EntityManager, app: Application): Promise<ChecklistItem[]> {
  // Sequential on purpose: inside a transaction all queries share one connection.
  const product = await m.findOneByOrFail(Product, { id: app.productId });
  const decision = await m.findOne(DecisionRecord, { where: { applicationId: app.id }, order: { sequence: 'DESC' } });
  const approval = await m.findOne(Approval, { where: { applicationId: app.id, action: 'APPROVE' }, order: { createdAt: 'DESC' } });
  const signed = await m.findOne(CaseActivity, { where: { applicationId: app.id, action: 'BORROWER_ACCEPTED_AND_SIGNED' } });
  const loan = await m.findOneBy(LoanAccount, { applicationId: app.id });
  const amt = app.approvedAmountCentavos;
  const ten = app.approvedTenorMonths;
  const autoApproved = decision?.outcome === 'APPROVE';
  const committee = app.committeeResolution;
  return [
    { id: 'CONSENT', label: 'Borrower consent on record', passed: !!app.consentGivenAt, detail: app.consentGivenAt ? `${app.consentTermsVersion}, ${app.consentChannel ? CONSENT_CHANNEL_TEXT[app.consentChannel] ?? 'recorded' : 'recorded'}` : 'missing' },
    {
      id: 'APPROVAL', label: 'Approval complete', passed: !!app.approvedAt && (product.secured ? committee?.outcome === 'APPROVED' : autoApproved || !!approval),
      detail: product.secured
        ? committee?.outcome === 'APPROVED' ? `approved by the credit committee (${committee.approve} of ${committee.approve + committee.decline} votes)` : 'not approved by the credit committee'
        : autoApproved ? `auto-approved by ${decision?.ruleSetVersion}` : approval ? 'approved by an approver within authority' : 'not approved',
    },
    {
      id: 'TERMS', label: 'Approved terms within product limits', passed: amt != null && ten != null && amt >= product.minAmountCentavos && amt <= product.maxAmountCentavos && ten >= product.minTenorMonths && ten <= product.maxTenorMonths && (product.secured ? !!app.approvedAnnualRateBp : !!app.approvedRateBpMonthly),
      detail: amt != null ? `${formatPhp(amt)} over ${ten} months` : 'no approved terms',
    },
    { id: 'SIGNED', label: 'Borrower accepted and signed (simulated e-signature)', passed: !!signed, detail: signed ? String((signed.details as { envelopeRef?: string }).envelopeRef ?? 'signed') : 'not signed' },
    { id: 'NO_LOAN', label: 'No loan account exists yet', passed: !loan, detail: loan ? loan.coreReference : 'none' },
    ...(product.secured ? await securedItems(m, app, product) : []),
  ];
}

/**
 * F5 conditions before a secured loan is booked (spec loan-booking): LTV of the approved amount within the limit, the
 * lien registered, fire and mortgage redemption insurance assigned, and the committee conditions marked as met.
 */
async function securedItems(m: EntityManager, app: Application, product: Product): Promise<ChecklistItem[]> {
  const c = await m.findOneBy(Collateral, { applicationId: app.id });
  const r = app.committeeResolution;
  const ltv = c?.appraisedValueCentavos && app.approvedAmountCentavos ? ltvPermille(app.approvedAmountCentavos, c.appraisedValueCentavos) : null;
  const limitPct = product.ltvLimitPct ?? 0;
  return [
    { id: 'LTV', label: 'Loan-to-value within the limit', passed: ltv !== null && ltv <= limitPct * 10, detail: ltv === null ? 'no appraisal' : `${ltv / 10}% against the ${limitPct}% limit` },
    { id: 'LIEN', label: 'Mortgage lien registered', passed: c?.lienStatus === 'REGISTERED', detail: c?.lienRef ?? 'not registered yet' },
    {
      id: 'INSURANCE', label: 'Fire and mortgage redemption insurance assigned to the bank', passed: c?.fireInsurance === 'ASSIGNED' && c?.mriInsurance === 'ASSIGNED',
      detail: `fire ${c?.fireInsurance === 'ASSIGNED' ? 'assigned' : 'pending'}, mortgage redemption ${c?.mriInsurance === 'ASSIGNED' ? 'assigned' : 'pending'}`,
    },
    {
      id: 'CONDITIONS', label: 'Committee conditions met', passed: !!r?.conditionsMetAt,
      detail: r?.conditionsMetAt ? r.conditionsNote ?? 'marked as met' : r?.conditions.length ? r.conditions.join('; ') : 'not yet confirmed by loan operations',
    },
  ];
}

/**
 * Case screen view of the checklist. Once the loan is booked, the "no loan account yet" gate has done its job, so it
 * reads as "booked once" with the core reference instead of an open item. Display only: the prepare gate in
 * BookingService still evaluates `preBookingChecklist` as is, so a second preparation stays refused.
 */
export function checklistForCaseScreen(items: ChecklistItem[], loanCoreReference: string | null): ChecklistItem[] {
  if (!loanCoreReference) return items;
  return items.map((c) => (c.id === 'NO_LOAN' ? { id: 'NO_LOAN', label: 'Booked once in core banking', passed: true, detail: loanCoreReference } : c));
}
