import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { Application, CommitteeResolution } from '../applications/application.entity';
import { CaseService } from '../applications/case.service';
import { Recommendation } from '../applications/recommendation.entity';
import { DecisionRecord } from '../decision/decision-record.entity';
import { User } from '../auth/user.entity';
import { Product } from '../catalog/product.entity';
import { DomainError, Errors } from '@whitebank/core';
import { formatPhp } from '@whitebank/shared';
import { storeDocument } from '../documents/documents';
import { APPRAISAL, AppraisalPort } from '@whitebank/contracts';
import { TENANT_BANK } from '../compliance/borrower-notice';
import { Collateral } from './collateral.entity';
import { CommitteeVote, CommitteeVoteValue } from './committee-vote.entity';
import { COMMITTEE_QUORUM, ltvPermille, maxLoanWithinLtv, resolveCommittee } from './ltv';

export interface RegisterCollateral { type: string; description: string; titleNo: string; ownerName: string; developerAccount?: string }

/** Statuses in which the loan officer works on the collateral (before recommending). */
const OFFICER_STATUSES = ['REFERRED', 'INFO_REQUESTED'] as const;
/** Statuses in which loan operations record the lien, insurance and conditions (before booking). */
const OPS_STATUSES = ['APPROVED', 'READY_FOR_BOOKING'] as const;
/** LTV_ABOVE_LIMIT suggests the largest amount within the limit, rounded down to PHP 100,000. */
const LTV_STEP_CENTAVOS = 100_000_00;
/** What the borrower is told after a committee decline (simulated app notice; no votes, scores or rule names). */
export const COMMITTEE_DECLINE_NOTICE = `Thank you for applying for a ${TENANT_BANK} home loan. After careful review by our credit committee, we are unable to approve your application at this time. This decision does not affect your existing accounts with us.`;

/**
 * PRD F5: collateral, appraisal and LTV; credit committee votes, quorum, conditions and minutes; lien, insurance and
 * conditions before booking. Every state change writes a case activity row in the same transaction.
 */
@Injectable()
export class CollateralService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly cases: CaseService,
    @Inject(APPRAISAL) private readonly appraiser: AppraisalPort,
  ) {}

  private async securedProduct(m: EntityManager, app: Application) {
    const product = await m.findOneByOrFail(Product, { id: app.productId });
    if (!product.secured) throw new DomainError(HttpStatus.CONFLICT, 'NOT_SECURED', `${product.name} is not a secured product, so it has no collateral or credit committee.`);
    return product;
  }

  async register(id: string, dto: RegisterCollateral, user: User) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, [...OFFICER_STATUSES], 'register collateral');
      await this.securedProduct(m, app);
      if (await m.findOneBy(Collateral, { applicationId: id })) throw new DomainError(HttpStatus.CONFLICT, 'COLLATERAL_EXISTS', 'Collateral is already registered on this case.');
      const [{ nextval }] = await m.query(`SELECT nextval('collateral_ref_seq')`);
      const c = await m.save(Collateral, m.create(Collateral, { ...dto, developerAccount: dto.developerAccount ?? null, applicationId: id, ref: `COL-${String(nextval).padStart(4, '0')}` }));
      await this.cases.log(m, id, user, 'COLLATERAL_REGISTERED', { collateralRef: c.ref, type: c.type, titleNo: c.titleNo, description: c.description, payoutDestination: c.developerAccount ?? 'Borrower settlement account' });
      return c;
    });
  }

  /**
   * Orders the appraisal from the simulated appraiser and records the value and the LTV. The external call happens
   * before the lock; an outage or timeout throws (503) and nothing is stored.
   */
  async appraise(id: string, user: User) {
    const pre = await this.ds.manager.findOneBy(Application, { id });
    if (!pre) throw Errors.notFound('Application');
    this.cases.requireStatus(pre, [...OFFICER_STATUSES], 'order an appraisal');
    await this.securedProduct(this.ds.manager, pre);
    const col = await this.ds.manager.findOneBy(Collateral, { applicationId: id });
    if (!col) throw new DomainError(HttpStatus.CONFLICT, 'COLLATERAL_REQUIRED', 'Register the collateral before ordering its appraisal.');
    const r = await this.appraiser.appraise({ collateralRef: col.ref, titleNo: col.titleNo, description: col.description });
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, [...OFFICER_STATUSES], 'record an appraisal');
      const product = await this.securedProduct(m, app);
      const c = await m.findOneByOrFail(Collateral, { applicationId: id });
      const ltv = ltvPermille(app.requestedAmountCentavos!, r.valueCentavos);
      Object.assign(c, { appraisedValueCentavos: r.valueCentavos, appraiser: r.appraiser, appraisalRef: r.reference, appraisedAt: new Date(), ltvPermille: ltv });
      await m.save(Collateral, c);
      // The officer who ordered the appraisal is the actor; the value itself comes from the simulated appraiser.
      await this.cases.log(m, id, user, 'APPRAISAL_RECEIVED', {
        collateralRef: c.ref, valueCentavos: r.valueCentavos, appraiser: r.appraiser, appraisalRef: r.reference,
        ltvPct: ltv / 10, limitPct: product.ltvLimitPct, aboveLimit: ltv > product.ltvLimitPct! * 10,
      });
      return c;
    });
  }

  /**
   * LTV check for the officer's recommendation on a secured case: an appraisal is required (409 COLLATERAL_REQUIRED),
   * and the recommended amount must keep the LTV within the product limit (400 LTV_ABOVE_LIMIT with the largest amount
   * that fits, rounded down to PHP 100,000). LTV exceptions are not offered (deferred, design D12).
   */
  static async checkForRecommendation(m: EntityManager, app: Application, product: Product, amountCentavos: number) {
    const c = await m.findOneBy(Collateral, { applicationId: app.id });
    if (!c?.appraisedValueCentavos) throw new DomainError(HttpStatus.CONFLICT, 'COLLATERAL_REQUIRED', 'Register the collateral and record its appraisal before recommending a secured loan.');
    const ltv = ltvPermille(amountCentavos, c.appraisedValueCentavos);
    const limitPct = product.ltvLimitPct!;
    if (ltv > limitPct * 10) {
      const maxAmount = maxLoanWithinLtv(c.appraisedValueCentavos, limitPct, LTV_STEP_CENTAVOS);
      throw new DomainError(HttpStatus.BAD_REQUEST, 'LTV_ABOVE_LIMIT',
        `Loan-to-value ${ltv / 10}% is above the ${limitPct}% limit. Recommend ${formatPhp(maxAmount)} or less (largest amount within the limit, rounded down to PHP 100,000).`,
        { ltvPct: ltv / 10, limitPct, maxAmountCentavos: maxAmount });
    }
    return { ltvPct: ltv / 10 };
  }

  /** A committee member votes. At quorum the majority decides; minutes are stored on the case. */
  async vote(id: string, vote: CommitteeVoteValue, conditions: string | undefined, note: string | undefined, approver: User) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['RECOMMENDED'], 'vote in the credit committee');
      const product = await this.securedProduct(m, app);
      const cond = conditions?.trim() || null;
      const memo = note?.trim() || null;
      if (vote === 'APPROVE_WITH_CONDITIONS' && (cond?.length ?? 0) < 5) throw Errors.validation([{ field: 'conditions', message: 'State the conditions (at least 5 characters)' }]);
      if (await m.findOneBy(CommitteeVote, { applicationId: id, approverId: approver.id })) throw new DomainError(HttpStatus.CONFLICT, 'ALREADY_VOTED', 'You have already voted on this case. A vote cannot be changed.');
      const rec = await m.findOneOrFail(Recommendation, { where: { applicationId: id, active: true } });
      // A decline recommendation has no terms, so the committee cannot approve it (same rule as a single approval).
      if (rec.action === 'DECLINE' && vote !== 'DECLINE') {
        throw new DomainError(HttpStatus.CONFLICT, 'RECOMMENDATION_IS_DECLINE', 'The loan officer recommends declining, so there are no terms to approve. Vote to decline.');
      }
      await m.insert(CommitteeVote, { applicationId: id, approverId: approver.id, vote, conditions: vote === 'APPROVE_WITH_CONDITIONS' ? cond : null, note: memo });
      await this.cases.log(m, id, approver, 'COMMITTEE_VOTE', { vote, conditions: vote === 'APPROVE_WITH_CONDITIONS' ? cond : null, note: memo });

      const votes = await m.find(CommitteeVote, { where: { applicationId: id }, order: { createdAt: 'ASC' } });
      const result = resolveCommittee(votes);
      if (!result) return app;
      const resolution: CommitteeResolution = { ...result, quorum: COMMITTEE_QUORUM, resolvedAt: new Date().toISOString(), conditionsMetAt: null, conditionsMetById: null, conditionsNote: null };
      const collateral = await m.findOneBy(Collateral, { applicationId: id });
      const members = await m.find(User, { where: { id: In(votes.map((v) => v.approverId)) } });
      const nameOf = new Map(members.map((u) => [u.id, u.name]));
      const ltv = collateral?.appraisedValueCentavos && rec.amountCentavos ? ltvPermille(rec.amountCentavos, collateral.appraisedValueCentavos) : null;
      await storeDocument(m, {
        applicationId: id, kind: 'COMMITTEE_MINUTES', title: 'Credit committee minutes', source: 'GENERATED',
        content: [
          `CREDIT COMMITTEE MINUTES ${app.ref}`,
          `Recommendation: ${rec.action === 'DECLINE' ? 'decline' : `${formatPhp(rec.amountCentavos!)} over ${rec.tenorMonths} months`} at ${((product.annualRateBp ?? 0) / 100).toFixed(2)}% a year`,
          collateral && ltv !== null
            ? `Collateral: ${collateral.ref}, ${collateral.description}, appraised ${formatPhp(collateral.appraisedValueCentavos!)}, LTV ${ltv / 10}% (limit ${product.ltvLimitPct}%)`
            : `Collateral: ${collateral ? `${collateral.ref}, not appraised` : 'none registered'}`,
          `Quorum: ${COMMITTEE_QUORUM}. Votes:`,
          ...votes.map((v) => `- ${nameOf.get(v.approverId)}: ${v.vote.toLowerCase().replace(/_/g, ' ')}${v.conditions ? ` (${v.conditions})` : ''}`),
          `Resolution: ${result.outcome.toLowerCase()} (${result.approve} for, ${result.decline} against)`,
          ...(result.conditions.length ? ['Conditions:', ...result.conditions.map((c) => `- ${c}`)] : []),
          'Synthetic document for the WhiteBank Lending demo.',
        ].join('\n'),
      });
      // The recommendation stays active after the committee decides, as after a single approver's approve or decline
      // (review.service.ts): only a return to the officer retires it. Reports count overrides over active
      // recommendations, so retiring it here dropped every committee case from the decision mix.
      if (result.outcome === 'APPROVED') {
        // Price at the rate frozen in the decision the recommendation was based on, not the live product row.
        const decision = await m.findOneByOrFail(DecisionRecord, { id: rec.decisionRecordId });
        const frozenRate = decision.inputs.product.pricing?.annualRateBp ?? product.annualRateBp;
        return this.cases.transition(m, app, 'APPROVED', approver, 'COMMITTEE_APPROVED', { ...result, quorum: COMMITTEE_QUORUM, amountCentavos: rec.amountCentavos, tenorMonths: rec.tenorMonths, annualRateBp: frozenRate }, {
          committeeResolution: resolution, approvedAmountCentavos: rec.amountCentavos, approvedTenorMonths: rec.tenorMonths,
          approvedRateBpMonthly: null, approvedAnnualRateBp: frozenRate, approvedAt: new Date(),
        });
      }
      const declined = await this.cases.transition(m, app, 'DECLINED', approver, 'COMMITTEE_DECLINED', { ...result, quorum: COMMITTEE_QUORUM }, { committeeResolution: resolution });
      await this.cases.log(m, id, 'SYSTEM', 'BORROWER_NOTIFIED', { kind: 'DECLINE_NOTICE', channel: 'WhiteBank app (simulated)', message: COMMITTEE_DECLINE_NOTICE });
      return declined;
    });
  }

  /** Loan operations update on an approved secured case, with its activity row, in one transaction. */
  private async opsUpdate(id: string, user: User, action: string, apply: (c: Collateral, app: Application) => Record<string, unknown>) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, [...OPS_STATUSES], 'update the collateral');
      await this.securedProduct(m, app);
      const c = await m.findOne(Collateral, { where: { applicationId: id }, lock: { mode: 'pessimistic_write' } });
      if (!c) throw new DomainError(HttpStatus.CONFLICT, 'COLLATERAL_REQUIRED', 'No collateral on this case.');
      const details = apply(c, app);
      await m.save(Collateral, c);
      await m.save(Application, app);
      await this.cases.log(m, id, user, action, details);
      return c;
    });
  }

  registerLien(id: string, lienRef: string, user: User) {
    return this.opsUpdate(id, user, 'LIEN_REGISTERED', (c) => {
      if (c.lienStatus === 'REGISTERED') throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', `The lien is already registered (${c.lienRef}).`);
      Object.assign(c, { lienStatus: 'REGISTERED', lienRef });
      return { collateralRef: c.ref, lienRef };
    });
  }

  assignInsurance(id: string, kind: 'FIRE' | 'MRI', user: User) {
    const label = kind === 'FIRE' ? 'Fire insurance' : 'Mortgage redemption insurance';
    return this.opsUpdate(id, user, 'INSURANCE_ASSIGNED', (c) => {
      const field = kind === 'FIRE' ? 'fireInsurance' : 'mriInsurance';
      if (c[field] === 'ASSIGNED') throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', `${label} is already assigned to the bank.`);
      c[field] = 'ASSIGNED';
      return { collateralRef: c.ref, insurance: kind, label };
    });
  }

  confirmConditions(id: string, note: string, user: User) {
    return this.opsUpdate(id, user, 'COMMITTEE_CONDITIONS_MET', (_c, app) => {
      const r = app.committeeResolution;
      if (!r || r.outcome !== 'APPROVED') throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', 'There is no committee approval on this case.');
      if (r.conditionsMetAt) throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', 'The committee conditions were already marked as met.');
      app.committeeResolution = { ...r, conditionsMetAt: new Date().toISOString(), conditionsMetById: user.id, conditionsNote: note };
      return { conditions: r.conditions, note };
    });
  }
}
