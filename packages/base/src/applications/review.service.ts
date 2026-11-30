import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { User } from '../auth/user.entity';
import { Product } from '../catalog/product.entity';
import { DomainError, Errors } from '@whitebank/core';
import { addMonthsClamped, formatPhp } from '@whitebank/shared';
import { loanDocuments, storeDocument } from '../documents/documents';
import { TENANT_BANK } from '../compliance/borrower-notice';
import { DecisionRecord } from '../decision/decision-record.entity';
import { CORE_BANKING, CoreBankingPort, E_SIGNATURE, ESignaturePort } from '@whitebank/contracts';
import { canView, manilaToday } from './case.service';
import { CollateralService } from '../collateral/collateral.service';
import { Application } from './application.entity';
import { Approval } from './approval.entity';
import { CaseService } from './case.service';
import { ApprovalDto, RecommendDto } from './dto';
import { Recommendation } from './recommendation.entity';

/** Core quote for the approved terms: add-on monthly rate, or the fixed annual rate of an amortizing home loan (ADR-001 R3a). */
export function quoteRequest(app: Application) {
  return {
    principalCentavos: app.approvedAmountCentavos!, rateBpMonthly: app.approvedRateBpMonthly ?? 0, tenorMonths: app.approvedTenorMonths!,
    ...(app.approvedAnnualRateBp != null ? { pricingMethod: 'AMORTIZING' as const, annualRateBp: app.approvedAnnualRateBp } : {}),
  };
}

/** Referral review (officer recommends), approval (approver within authority) and borrower acceptance. */
@Injectable()
export class ReviewService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly cases: CaseService,
    @Inject(E_SIGNATURE) private readonly esign: ESignaturePort,
    @Inject(CORE_BANKING) private readonly core: CoreBankingPort,
  ) {}

  /** LND-CMP-002 disclosure figures for the approved offer, calculated by core (simulated). */
  async offerQuote(id: string, user: User) {
    const app = await this.ds.manager.findOneBy(Application, { id });
    if (!app) throw Errors.notFound('Application');
    if (!canView(user, app)) throw Errors.forbidden('This case is not in your queue');
    if (!app.approvedAmountCentavos || !app.approvedTenorMonths || (!app.approvedRateBpMonthly && !app.approvedAnnualRateBp)) throw Errors.invalidState(app.status, 'quote an offer');
    return this.core.quote(quoteRequest(app));
  }

  async recommend(id: string, dto: RecommendDto, officer: User) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['REFERRED'], 'recommend');
      const product = await m.findOneByOrFail(Product, { id: app.productId });
      const decision = await m.findOneOrFail(DecisionRecord, { where: { applicationId: id }, order: { sequence: 'DESC' } });

      let amount: number | null = null;
      let tenor: number | null = null;
      if (dto.action === 'APPROVE') {
        amount = app.requestedAmountCentavos;
        tenor = app.requestedTenorMonths;
        if ((dto.amountCentavos != null && dto.amountCentavos !== amount) || (dto.tenorMonths != null && dto.tenorMonths !== tenor)) {
          throw Errors.validation([{ field: 'action', message: 'Different terms need a counter-offer, not an approval' }]);
        }
      } else if (dto.action === 'COUNTER_OFFER') {
        const errors: { field: string; message: string }[] = [];
        if (dto.amountCentavos == null) errors.push({ field: 'amountCentavos', message: 'Counter-offer amount is required' });
        if (dto.tenorMonths == null) errors.push({ field: 'tenorMonths', message: 'Counter-offer tenor is required' });
        if (errors.length) throw Errors.validation(errors);
        amount = dto.amountCentavos!;
        tenor = dto.tenorMonths!;
        if (amount < product.minAmountCentavos || amount > product.maxAmountCentavos) errors.push({ field: 'amountCentavos', message: `Amount must be between ${formatPhp(product.minAmountCentavos)} and ${formatPhp(product.maxAmountCentavos)}` });
        if (tenor < product.minTenorMonths || tenor > product.maxTenorMonths) errors.push({ field: 'tenorMonths', message: `Tenor must be between ${product.minTenorMonths} and ${product.maxTenorMonths} months` });
        if (errors.length) throw Errors.validation(errors);
      }

      // F5: a secured loan needs an appraised collateral and an LTV within the product limit before it goes to committee.
      const ltv = product.secured && dto.action !== 'DECLINE' ? await CollateralService.checkForRecommendation(m, app, product, amount!) : null;

      // Override = the recommendation differs from what the engine suggested.
      const s = decision.result.suggestion;
      // Review fix: with no suggestion (the engine declined, then routing sent it to a person), declining agrees with the engine.
      const isOverride = !s
        ? !(dto.action === 'DECLINE' && decision.result.outcome === 'DECLINE')
        : dto.action === 'DECLINE'
          ? s.action !== 'DECLINE'
          : s.action === 'DECLINE' || amount !== s.amountCentavos || tenor !== s.tenorMonths;
      if (isOverride && (!dto.overrideReasonCode || (dto.note?.trim().length ?? 0) < 10)) {
        throw new DomainError(HttpStatus.BAD_REQUEST, 'OVERRIDE_REASON_REQUIRED',
          'This recommendation differs from the system suggestion. Give an override reason code and a note of at least 10 characters.',
          { suggestion: s });
      }

      await m.update(Recommendation, { applicationId: id, active: true }, { active: false });
      const rec = await m.save(Recommendation, m.create(Recommendation, {
        applicationId: id, decisionRecordId: decision.id, officerId: officer.id, action: dto.action,
        amountCentavos: amount, tenorMonths: tenor, isOverride, overrideReasonCode: isOverride ? dto.overrideReasonCode! : null, note: dto.note ?? null, active: true,
      }));
      await this.cases.transition(m, app, 'RECOMMENDED', officer, 'RECOMMENDED', {
        recommendationId: rec.id, action: dto.action, amountCentavos: amount, tenorMonths: tenor, isOverride, overrideReasonCode: rec.overrideReasonCode, note: rec.note,
        ...(product.secured ? { toCommittee: true, ...(ltv ? { ltvPct: ltv.ltvPct } : {}) } : {}),
      }, { recommendedAt: new Date() });
      return rec;
    });
  }

  async decideApproval(id: string, dto: ApprovalDto, approver: User) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['RECOMMENDED'], 'approve or decline');
      // F5: a secured loan is decided by the three-member credit committee, never by one approver.
      const product = await m.findOneByOrFail(Product, { id: app.productId });
      if (product.secured) throw new DomainError(HttpStatus.CONFLICT, 'COMMITTEE_REQUIRED', 'A secured loan is decided by the credit committee. Vote on the case instead.');
      const rec = await m.findOneOrFail(Recommendation, { where: { applicationId: id, active: true } });
      if (rec.officerId === approver.id) throw Errors.makerChecker('You recommended this case, so you cannot also approve it');
      if (dto.action !== 'APPROVE' && (dto.note?.trim().length ?? 0) < 5) {
        throw Errors.validation([{ field: 'note', message: 'A note is required to decline or return a case' }]);
      }

      const approval = m.create(Approval, {
        applicationId: id, recommendationId: rec.id, approverId: approver.id, action: dto.action,
        amountCentavos: rec.amountCentavos, limitAtTimeCentavos: approver.authorityLimitCentavos, note: dto.note ?? null,
      });

      if (dto.action === 'APPROVE') {
        if (rec.action === 'DECLINE') throw new DomainError(HttpStatus.CONFLICT, 'RECOMMENDATION_IS_DECLINE', 'The officer recommended decline. Decline the case or return it to the officer.');
        const limit = approver.authorityLimitCentavos ?? 0;
        if (rec.amountCentavos! > limit) {
          // Audit the blocked attempt in its own transaction so it survives the rollback of this one.
          await this.ds.transaction((m2) => this.cases.log(m2, id, approver, 'APPROVAL_BLOCKED_AUTHORITY', { amountCentavos: rec.amountCentavos, limitCentavos: limit }));
          throw new DomainError(HttpStatus.FORBIDDEN, 'AUTHORITY_LIMIT_EXCEEDED',
            `${formatPhp(rec.amountCentavos!)} is above your approval authority of ${formatPhp(limit)}. An approver with a higher limit must act.`,
            { amountCentavos: rec.amountCentavos, limitCentavos: limit });
        }
        const decision = await m.findOneByOrFail(DecisionRecord, { id: rec.decisionRecordId });
        await m.save(Approval, approval);
        return this.cases.transition(m, app, 'APPROVED', approver, 'APPROVED', { approvalId: approval.id, amountCentavos: rec.amountCentavos, tenorMonths: rec.tenorMonths, limitCentavos: limit, note: dto.note }, {
          approvedAmountCentavos: rec.amountCentavos, approvedTenorMonths: rec.tenorMonths, approvedRateBpMonthly: decision.result.rateBpMonthly, approvedAt: new Date(),
        });
      }
      await m.save(Approval, approval);
      if (dto.action === 'DECLINE') return this.cases.transition(m, app, 'DECLINED', approver, 'DECLINED_BY_APPROVER', { approvalId: approval.id, note: dto.note });
      rec.active = false;
      await m.save(Recommendation, rec);
      return this.cases.transition(m, app, 'REFERRED', approver, 'RETURNED_TO_OFFICER', { approvalId: approval.id, note: dto.note }, { recommendedAt: app.recommendedAt });
    });
  }

  /** Officer records that the borrower accepted the approved terms and signed (SIMULATED e-signature). */
  async recordAcceptance(id: string, officer: User) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['APPROVED'], 'record borrower acceptance');
      const applicant = await m.query(`SELECT full_name FROM applicants WHERE id = $1`, [app.applicantId]);
      const { envelopeRef } = await this.esign.recordSignature({
        applicationRef: app.ref, signerName: applicant[0].full_name, amountCentavos: app.approvedAmountCentavos!, tenorMonths: app.approvedTenorMonths!,
      });
      // Record exactly what the borrower was shown (disclosure) alongside the signature.
      const disclosure = await this.core.quote(quoteRequest(app));
      const firstDue = addMonthsClamped(manilaToday(), 1);
      for (const d of loanDocuments({ ref: app.ref, borrower: applicant[0].full_name, bank: TENANT_BANK, q: disclosure, firstDue })) {
        await storeDocument(m, { applicationId: app.id, ...d, source: 'GENERATED', signatureRef: envelopeRef });
      }
      return this.cases.transition(m, app, 'READY_FOR_BOOKING', officer, 'BORROWER_ACCEPTED_AND_SIGNED', { envelopeRef, simulated: true, disclosure, documents: 3 });
    });
  }
}
