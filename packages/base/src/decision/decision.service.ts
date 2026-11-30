import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { isDeepStrictEqual } from 'util';
import { DataSource } from 'typeorm';
import { Application } from '../applications/application.entity';
import { Actor, canView, CaseService, manilaToday } from '../applications/case.service';
import { User } from '../auth/user.entity';
import { Applicant } from '../catalog/applicant.entity';
import { Product } from '../catalog/product.entity';
import { Errors } from '@whitebank/core';
import { BureauSubject, CREDIT_BUREAU, CreditBureauPort, ExternalServiceError, KYC_AML, KycAmlPort, KycAmlResult } from '@whitebank/contracts';
import { DecisionRecord } from './decision-record.entity';
import { decide, routeDecision, ROUTED_OUTCOME, verifiedIncomeOf, BureauReport, DecisionInputs } from '@whitebank/decision';
import { RuleSet } from './rule-set.entity';
import { AmlEscalation } from '../compliance/aml-escalation.entity';
import { borrowerDeclineNotice, BORROWER_NOTICE_CHANNEL } from '../compliance/borrower-notice';

/** Runs an external call; a simulated outage or timeout comes back as `[null, kind]` instead of throwing. */
async function outcomeOf<T>(call: () => Promise<T>): Promise<[T | null, string | null]> {
  try {
    return [await call(), null];
  } catch (e) {
    if (!(e instanceof ExternalServiceError)) throw e;
    return [null, e.kind];
  }
}

@Injectable()
export class DecisionService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly cases: CaseService,
    @Inject(CREDIT_BUREAU) private readonly bureau: CreditBureauPort,
    @Inject(KYC_AML) private readonly kycAml: KycAmlPort,
  ) {}

  /**
   * Gathers inputs (applicant, application, KYC and AML screening, bureau), runs the pure engine, stores the decision record and moves
   * the application, all in one transaction. A screening or bureau failure is captured as an input, not thrown.
   */
  async run(applicationId: string, triggeredBy: Actor): Promise<DecisionRecord> {
    const pre = await this.ds.manager.findOne(Application, { where: { id: applicationId }, relations: { applicant: true } });
    if (!pre) throw Errors.notFound('Application');
    this.cases.requireStatus(pre, ['SUBMITTED', 'PENDING_MANUAL_REVIEW'], 'run a credit decision');
    const a = pre.applicant as Applicant;
    const subject: BureauSubject = { applicantRef: a.ref, fullName: a.fullName, birthDate: a.birthDate, bureauProfileKey: a.bureauProfileKey };

    // External calls happen before the transaction; a failure becomes an input (never a decline on its own).
    const [kyc, kycError] = await outcomeOf<KycAmlResult>(() => this.kycAml.screen(subject));
    const [bureau, bureauError] = await outcomeOf<BureauReport>(() => this.bureau.fetchReport(subject));

    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, applicationId);
      this.cases.requireStatus(app, ['SUBMITTED', 'PENDING_MANUAL_REVIEW'], 'run a credit decision');
      // Re-read the applicant after the lock, so the stored inputs match the data at decision time.
      const applicant = await m.findOneByOrFail(Applicant, { id: app.applicantId });
      const product = await m.findOneByOrFail(Product, { id: app.productId });
      // Use the version pinned at submission (LND-PC-006); fall back to the product's active one for older cases.
      const ruleSet = await m.findOneByOrFail(RuleSet, { version: app.ruleSetVersion ?? product.activeRuleSetVersion });
      const inputs: DecisionInputs = {
        asOfDate: manilaToday(),
        application: {
          requestedAmountCentavos: app.requestedAmountCentavos!, requestedTenorMonths: app.requestedTenorMonths!,
          // F3: the officer's income choice after a payslip mismatch (absent when there was nothing to confirm).
          ...(app.incomeChoice ? { incomeBasis: app.incomeChoice } : {}),
        },
        product: {
          code: product.code, minAmountCentavos: product.minAmountCentavos, autoApproveLimitCentavos: product.autoApproveLimitCentavos,
          // F5: only a secured product adds these (optional), so personal loan inputs stay as before.
          ...(product.secured ? { secured: true } : {}),
          ...(product.pricingMethod === 'AMORTIZING' && product.annualRateBp != null ? { pricing: { method: 'AMORTIZING' as const, annualRateBp: product.annualRateBp } } : {}),
        },
        applicant: {
          birthDate: applicant.birthDate,
          employmentYears: applicant.employmentYears,
          declaredMonthlyIncomeCentavos: applicant.declaredMonthlyIncomeCentavos,
          // F3: the payslip scan beats the applicant record when it read an income above zero; the source is stored.
          ...verifiedIncomeOf(app.documentScans?.PAYSLIP?.incomeCentavos, applicant.verifiedMonthlyIncomeCentavos),
          monthlyObligationsCentavos: applicant.monthlyObligationsCentavos,
          existingDefault: applicant.existingDefault,
          salaryCreditingCustomer: applicant.salaryCreditingCustomer,
        },
        kyc,
        kycError,
        bureau,
        bureauError,
      };
      const result = decide(inputs, ruleSet.config);
      const { max } = await m.createQueryBuilder(DecisionRecord, 'd').select('MAX(d.sequence)', 'max').where('d.application_id = :id', { id: app.id }).getRawOne();
      const record = await m.save(DecisionRecord, m.create(DecisionRecord, {
        applicationId: app.id,
        sequence: (max ?? 0) + 1,
        ruleSetVersion: result.ruleSetVersion,
        engineVersion: result.engineVersion,
        outcome: result.outcome,
        score: result.score,
        grade: result.grade,
        inputs,
        result,
        // F8 (PRD 7.5): shadow mode, automation off and the kill switch send the case to a person; knockouts still decline.
        routing: routeDecision(result, { mode: product.automationMode, killSwitch: product.killSwitch }),
      }));

      const routing = record.routing!;
      const to = routing.status;
      const patch: Partial<Application> =
        to === 'APPROVED'
          ? { approvedAmountCentavos: app.requestedAmountCentavos, approvedTenorMonths: app.requestedTenorMonths, approvedRateBpMonthly: result.rateBpMonthly, approvedAt: new Date() }
          : {};
      // The action names the outcome applied to the case after routing; when routing changed it, the engine's own
      // recommendation and the routing reason are kept in the details.
      await this.cases.transition(m, app, to, 'SYSTEM', `DECISION_${ROUTED_OUTCOME[to]}`, {
        decisionRecordId: record.id,
        sequence: record.sequence,
        score: result.score,
        grade: result.grade,
        ruleSetVersion: result.ruleSetVersion,
        reasons: result.reasons,
        ...(routing.reason ? { engineRecommendation: result.outcome, routing: routing.reason, automationMode: routing.mode, killSwitch: routing.killSwitch } : {}),
        triggeredBy: triggeredBy === 'SYSTEM' ? 'SYSTEM' : triggeredBy.name,
      }, patch);
      if (to === 'DECLINED') {
        const codes = result.reasons.map((r) => r.code);
        // F6: a sanctions match opens one escalation for Compliance (unique per case); the borrower is never told why.
        if (codes.includes('KO_SANCTIONS') && !(await m.existsBy(AmlEscalation, { applicationId: app.id }))) {
          const esc = await m.save(AmlEscalation, m.create(AmlEscalation, {
            applicationId: app.id, matchSummary: `Sanctions match at KYC and AML screening (ref ${inputs.kyc?.reference ?? 'unknown'})`, status: 'OPEN', openedAt: new Date(),
          }));
          await this.cases.log(m, app.id, 'SYSTEM', 'AML_ESCALATED', { escalationId: esc.id, decisionRecordId: record.id });
        }
        const ages = { minAge: ruleSet.config.knockouts.minAge, maxAge: ruleSet.config.knockouts.maxAge };
        await this.cases.log(m, app.id, 'SYSTEM', 'BORROWER_NOTIFIED', { kind: 'DECLINE_NOTICE', channel: BORROWER_NOTICE_CHANNEL, message: borrowerDeclineNotice(codes, ages, product.name) });
      }
      return record;
    });
  }

  /** Re-runs the engine on the stored inputs with the stored rule set version and compares. */
  async replay(decisionId: string, user: User) {
    const rec = await this.ds.manager.findOneBy(DecisionRecord, { id: decisionId });
    if (!rec) throw Errors.notFound('Decision record');
    const app = await this.ds.manager.findOneByOrFail(Application, { id: rec.applicationId });
    if (!canView(user, app)) throw Errors.forbidden('This case is not in your queue');
    const ruleSet = await this.ds.manager.findOneByOrFail(RuleSet, { version: rec.ruleSetVersion });
    // Design D3: engine-1.2.0 only added optional inputs, so a record stored by an older engine re-runs on the current
    // engine and is compared under the engine version it was stored with (the logic, not the label, must match).
    const recomputed = { ...decide(rec.inputs, ruleSet.config), engineVersion: rec.result.engineVersion };
    // Routing is re-derived from the automation stored with the record; records from before routing have none.
    const routing = rec.routing ? routeDecision(recomputed, { mode: rec.routing.mode, killSwitch: rec.routing.killSwitch }) : null;
    // Structural comparison: Postgres jsonb does not keep key order, so string comparison would be wrong.
    const matches = isDeepStrictEqual(JSON.parse(JSON.stringify(recomputed)), rec.result) && (rec.routing === null || isDeepStrictEqual(routing, rec.routing));
    return { decisionRecordId: rec.id, ruleSetVersion: rec.ruleSetVersion, engineVersion: rec.engineVersion, matches, stored: rec.result, recomputed, storedRouting: rec.routing, recomputedRouting: routing };
  }
}
