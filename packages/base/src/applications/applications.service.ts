import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, FindOptionsWhere, ILike, In, IsNull, Not, Repository } from 'typeorm';
import { HttpStatus } from '@nestjs/common';
import { User } from '../auth/user.entity';
import { Booking } from '../booking/booking.entity';
import { Disbursement } from '../booking/disbursement.entity';
import { LoanAccount } from '../booking/loan-account.entity';
import { ScheduleRowEntity } from '../booking/schedule-row.entity';
import { Applicant } from '../catalog/applicant.entity';
import { Product } from '../catalog/product.entity';
import { DomainError, Errors } from '@whitebank/core';
import { formatPhp, isLoanOps } from '@whitebank/shared';
import { DecisionRecord } from '../decision/decision-record.entity';
import { RuleSet } from '../decision/rule-set.entity';
import { Application, ApplicationStatus, Channel, IntakeSource, ScannedDocument } from './application.entity';
import { Approval } from './approval.entity';
import { CaseActivity } from './case-activity.entity';
import { canView, CaseService } from './case.service';
import { applyConsents, ASSISTED_CHANNEL, CONSENT_TERMS_VERSION, missingConsents } from './consent';
import { CreateApplicationDto, UpdateApplicationDto } from './dto';
import { Recommendation } from './recommendation.entity';
import { slaFor } from './sla';
import { CaseDocument } from '../documents/case-document.entity';
import { sha256, storeDocument } from '../documents/documents';
import { OCR, OcrPort } from '@whitebank/contracts';
import { payslipMismatch } from '@whitebank/decision';
import { checklistForCaseScreen, preBookingChecklist } from '../booking/pre-booking-checklist';
import { Collateral } from '../collateral/collateral.entity';
import { CommitteeVote } from '../collateral/committee-vote.entity';
import { COMMITTEE_QUORUM } from '../collateral/ltv';

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @InjectRepository(Application) private readonly apps: Repository<Application>,
    private readonly cases: CaseService,
    @Inject(OCR) private readonly ocr: OcrPort,
  ) {}

  /**
   * F3: the payslip income differs from the declared income by more than the tolerance of the rule set pinned (or active)
   * for the product, the same figure the engine uses for RF_INCOME_MISMATCH. Null when there is nothing to confirm.
   */
  private async mismatchOf(m: EntityManager, app: Pick<Application, 'applicantId' | 'productId' | 'ruleSetVersion' | 'documentScans'>) {
    const scanned = app.documentScans?.PAYSLIP?.incomeCentavos;
    if (scanned == null) return null;
    const applicant = await m.findOneByOrFail(Applicant, { id: app.applicantId });
    const product = await m.findOneByOrFail(Product, { id: app.productId });
    const rs = await m.findOneByOrFail(RuleSet, { version: app.ruleSetVersion ?? product.activeRuleSetVersion });
    return payslipMismatch(scanned, applicant.declaredMonthlyIncomeCentavos, rs.config.referral.incomeMismatchPct);
  }

  /**
   * F3: scan the customer's ID or payslip with OCR (simulated) on a draft. The OCR call runs before the transaction, so an
   * outage or timeout (503) records nothing. A new payslip reading clears an earlier income choice.
   */
  async scan(id: string, document: ScannedDocument, user: User) {
    const pre = await this.apps.findOne({ where: { id }, relations: { applicant: true } });
    if (!pre) throw Errors.notFound('Application');
    this.cases.requireStatus(pre, ['DRAFT'], 'scan documents');
    const r = await this.ocr.scan({ applicantRef: pre.applicant!.ref, document });
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['DRAFT'], 'scan documents');
      const at = new Date().toISOString();
      const scans = { ...(app.documentScans ?? {}) };
      if (document === 'PAYSLIP') scans.PAYSLIP = { scannedAt: at, fields: r.fields, incomeCentavos: r.incomeCentavos };
      else scans.GOVERNMENT_ID = { scannedAt: at, fields: r.fields };
      app.documentScans = scans;
      if (document === 'PAYSLIP') app.incomeChoice = null;
      await m.save(Application, app);
      // One document per scan: the kind carries the scan time, because a case keeps one document per kind.
      await storeDocument(m, {
        applicationId: app.id, kind: `${document}_SCAN_${at}`, title: document === 'PAYSLIP' ? 'Payslip (OCR scan)' : 'Government ID (OCR scan)',
        source: 'OCR_SCAN', content: r.fields.map((f) => `${f.name}: ${f.value}`).join('\n'),
      });
      const mismatch = document === 'PAYSLIP' ? await this.mismatchOf(m, app) : null;
      await this.cases.log(m, app.id, user, 'DOCUMENT_SCANNED', {
        document, provider: r.provider, fields: r.fields.length,
        ...(document === 'PAYSLIP' ? { incomeCentavos: r.incomeCentavos, mismatch: mismatch !== null } : {}),
      });
      return app;
    });
  }

  /** Field errors against product limits. `requireAll` is used on submit (completeness check). */
  validateTerms(p: Product, t: { requestedAmountCentavos?: number | null; requestedTenorMonths?: number | null; purpose?: string | null; consentCreditCheckAt?: Date | null; consentDataProcessingAt?: Date | null; consentTermsAt?: Date | null }, requireAll: boolean, extra: { field: string; message: string }[] = []) {
    const errors: { field: string; message: string }[] = [];
    const amt = t.requestedAmountCentavos;
    const ten = t.requestedTenorMonths;
    if (amt == null) {
      if (requireAll) errors.push({ field: 'requestedAmountCentavos', message: 'Loan amount is required' });
    } else if (amt < p.minAmountCentavos || amt > p.maxAmountCentavos) {
      errors.push({ field: 'requestedAmountCentavos', message: `Amount must be between ${formatPhp(p.minAmountCentavos)} and ${formatPhp(p.maxAmountCentavos)}` });
    }
    if (ten == null) {
      if (requireAll) errors.push({ field: 'requestedTenorMonths', message: 'Tenor is required' });
    } else if (ten < p.minTenorMonths || ten > p.maxTenorMonths) {
      errors.push({ field: 'requestedTenorMonths', message: `Tenor must be between ${p.minTenorMonths} and ${p.maxTenorMonths} months` });
    }
    if (requireAll && !t.purpose?.trim()) errors.push({ field: 'purpose', message: 'Loan purpose is required' });
    if (requireAll) errors.push(...missingConsents(t));
    errors.push(...extra);
    if (errors.length) throw Errors.validation(errors);
  }

  /** Creates a draft. Staff capture is channel BRANCH; partner intake (F4) passes channel EMAIL_INTAKE and what OCR read. */
  async create(dto: CreateApplicationDto, officer: User, origin: { channel: Channel; intakeSource: IntakeSource | null } = { channel: 'BRANCH', intakeSource: null }) {
    return this.ds.transaction(async (m) => {
      const applicant = await m.findOneBy(Applicant, { id: dto.applicantId });
      if (!applicant) throw Errors.validation([{ field: 'applicantId', message: 'Unknown applicant' }]);
      const product = await m.findOneBy(Product, { id: dto.productId });
      if (!product) throw Errors.validation([{ field: 'productId', message: 'Unknown product' }]);
      this.validateTerms(product, dto, false);
      // LND-INT-007: one open application per customer and product. Closed = declined or disbursed.
      // Lock the applicant row so two concurrent creates cannot both pass this check.
      await m.query(`SELECT id FROM applicants WHERE id = $1 FOR UPDATE`, [applicant.id]);
      const open = await m.findOne(Application, { where: { applicantId: applicant.id, productId: product.id, status: Not(In(['DECLINED', 'DISBURSED'])) } });
      if (open) {
        throw new DomainError(HttpStatus.CONFLICT, 'DUPLICATE_APPLICATION',
          `${applicant.fullName} already has an open ${product.name} application (${open.ref}). Continue that one instead.`,
          { existingApplicationId: open.id, existingRef: open.ref });
      }
      const [{ nextval }] = await m.query(`SELECT nextval('application_ref_seq')`);
      const draft = m.create(Application, {
        ref: `APP-${nextval}`,
        applicantId: applicant.id,
        productId: product.id,
        requestedAmountCentavos: dto.requestedAmountCentavos ?? null,
        requestedTenorMonths: dto.requestedTenorMonths ?? null,
        purpose: dto.purpose ?? null,
        status: 'DRAFT',
        channel: origin.channel,
        intakeSource: origin.intakeSource,
        createdById: officer.id,
      });
      const consents = applyConsents(draft, dto, new Date());
      const app = await m.save(Application, draft);
      await this.cases.log(m, app.id, officer, 'APPLICATION_CREATED', { applicant: applicant.fullName, channel: origin.channel }, null, 'DRAFT');
      if (origin.intakeSource) {
        const src = origin.intakeSource;
        await this.cases.log(m, app.id, 'SYSTEM', 'INTAKE_EXTRACTED', { fileName: src.fileName, provider: src.provider, fields: src.fields.length, flags: src.flags });
        await storeDocument(m, { applicationId: app.id, kind: 'INTAKE_FILE', title: src.fileName, source: 'EMAIL_INTAKE', content: src.fields.map((f) => `${f.name}: ${f.value} (${f.confidencePct}%)`).join('\n') });
      }
      await this.logConsents(m, app.id, officer, consents);
      return app;
    });
  }

  async update(id: string, dto: UpdateApplicationDto, officer: User) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['DRAFT'], 'edit');
      const product = await m.findOneByOrFail(Product, { id: app.productId });
      this.validateTerms(product, dto, false);
      const { consentCreditCheck, consentDataProcessing, consentTerms, incomeChoice, ...terms } = dto;
      Object.assign(app, terms);
      // F3: the income choice is only taken while the payslip scan shows a mismatch; it is logged with both amounts.
      let incomeConfirmed: Record<string, unknown> | null = null;
      if (incomeChoice !== undefined) {
        const mismatch = await this.mismatchOf(m, app);
        if (!mismatch) throw Errors.validation([{ field: 'incomeChoice', message: 'There is no income mismatch to confirm. Scan the payslip first.' }]);
        if (incomeChoice !== app.incomeChoice) {
          app.incomeChoice = incomeChoice;
          incomeConfirmed = { choice: incomeChoice, declaredCentavos: mismatch.declaredCentavos, payslipCentavos: mismatch.payslipCentavos, gapPct: mismatch.gapPermille / 10 };
        }
      }
      const consents = applyConsents(app, { consentCreditCheck, consentDataProcessing, consentTerms }, new Date());
      await m.save(Application, app);
      if (Object.keys(terms).length) await this.cases.log(m, app.id, officer, 'DRAFT_UPDATED', { ...terms });
      if (incomeConfirmed) await this.cases.log(m, app.id, officer, 'INCOME_CONFIRMED', incomeConfirmed);
      await this.logConsents(m, app.id, officer, consents);
      return app;
    });
  }

  /** One history row for consents given and one for consents withdrawn, each listing which ones. */
  private async logConsents(m: EntityManager, applicationId: string, officer: User, c: { given: string[]; withdrawn: string[] }) {
    const meta = { termsVersion: CONSENT_TERMS_VERSION, channel: ASSISTED_CHANNEL };
    if (c.given.length) await this.cases.log(m, applicationId, officer, 'CONSENT_RECORDED', { consents: c.given, ...meta });
    if (c.withdrawn.length) await this.cases.log(m, applicationId, officer, 'CONSENT_WITHDRAWN', { consents: c.withdrawn, ...meta });
  }

  /** DRAFT -> SUBMITTED after completeness and limit checks. The decision runs right after (DecisionService). */
  async submit(id: string, officer: User) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['DRAFT'], 'submit');
      const product = await m.findOneByOrFail(Product, { id: app.productId });
      // F3: a payslip mismatch needs the officer's income choice; listed with any other missing item.
      const mismatch = app.incomeChoice ? null : await this.mismatchOf(m, app);
      const incomeError = mismatch
        ? [{ field: 'incomeChoice', message: `The payslip shows ${formatPhp(mismatch.payslipCentavos)} but ${formatPhp(mismatch.declaredCentavos)} was declared. Confirm which income to use before submitting.` }]
        : [];
      this.validateTerms(product, app, true, incomeError);
      return this.cases.transition(m, app, 'SUBMITTED', officer, 'APPLICATION_SUBMITTED', { ruleSetVersion: product.activeRuleSetVersion },
        { submittedAt: new Date(), ruleSetVersion: product.activeRuleSetVersion });
    });
  }

  /**
   * The case list for the caller's role. `q` (already trimmed, 1 to 100 characters) narrows it to applications whose
   * number or applicant name contains the text, ignoring case (spec case-list-search, revamp-ui D13). Every search
   * branch repeats the role's own conditions, so a search can never show a case the role could not already see.
   */
  async list(user: User, status?: ApplicationStatus, q?: string) {
    // A role without case access gets an empty list, matching canView.
    if (!['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'COMPLIANCE'].includes(user.role) && !isLoanOps(user.role)) return [];
    const base: FindOptionsWhere<Application> = {};
    if (status) base.status = status;
    if (user.role === 'APPROVER') base.recommendedAt = Not(IsNull());
    if (isLoanOps(user.role)) base.approvedAt = Not(IsNull());
    const where = q ? searchWhere(base, q) : base;
    const apps = await this.apps.find({ where, relations: { applicant: true, product: true }, order: { updatedAt: 'DESC' } });
    if (!apps.length) return [];
    // Latest decision per application, for the queue's grade and reason columns.
    const latest: { application_id: string; outcome: string; grade: string | null; score: number | null; reasons: { code: string; message: string }[] }[] = await this.ds.query(
      `SELECT DISTINCT ON (application_id) application_id, outcome, grade, score, result->'reasons' AS reasons
         FROM decision_records WHERE application_id = ANY($1) ORDER BY application_id, sequence DESC`,
      [apps.map((a) => a.id)],
    );
    const byApp = new Map(latest.map((d) => [d.application_id, d]));
    // Booking and payout summary for the closing screens (booking queue, disbursements, booking exceptions).
    const closing: { application_id: string; booking_key: string; booking_status: string; attempts: number; last_error: string | null; prepared_by: string | null; core_reference: string | null; disbursed_centavos: string | null; destination: string | null; disbursed_at: Date | null }[] = await this.ds.query(
      `SELECT b.application_id, b.booking_key, b.status AS booking_status, b.attempts, b.last_error, u.name AS prepared_by,
              la.core_reference, d.amount_centavos AS disbursed_centavos, d.destination, d.disbursed_at
         FROM bookings b
         LEFT JOIN users u ON u.id = b.prepared_by_id
         LEFT JOIN loan_accounts la ON la.application_id = b.application_id
         LEFT JOIN disbursements d ON d.loan_account_id = la.id
        WHERE b.application_id = ANY($1)`,
      [apps.map((a) => a.id)],
    );
    const closingOf = new Map(closing.map((c) => [c.application_id, c]));
    const recs = await this.ds.manager.find(Recommendation, { where: { applicationId: In(apps.map((a) => a.id)), active: true } });
    const recOf = new Map(recs.map((r) => [r.applicationId, { action: r.action, amountCentavos: r.amountCentavos, tenorMonths: r.tenorMonths, isOverride: r.isOverride }]));
    // F5: committee votes cast on each secured case (the Committee screen shows "n of 3").
    const voteRows: { application_id: string; n: number }[] = await this.ds.query(
      `SELECT application_id, count(*)::int AS n FROM committee_votes WHERE application_id = ANY($1) GROUP BY application_id`, [apps.map((a) => a.id)]);
    const votesOf = new Map(voteRows.map((v) => [v.application_id, v.n]));
    const creators = await this.ds.manager.find(User, { where: { id: In([...new Set(apps.map((a) => a.createdById))]) } });
    const nameOf = new Map(creators.map((u) => [u.id, u.name]));
    const now = new Date();
    return apps.map((a) => {
      const d = byApp.get(a.id);
      return {
        ...a,
        createdByName: nameOf.get(a.createdById) ?? null,
        sla: slaFor(a.status, a.statusChangedAt, now),
        recommendation: recOf.get(a.id) ?? null,
        committeeVotes: a.product?.secured ? votesOf.get(a.id) ?? 0 : null,
        booking: closingOf.has(a.id) ? (({ booking_key, booking_status, attempts, last_error, prepared_by, core_reference, disbursed_centavos, destination, disbursed_at }) => ({
          bookingKey: booking_key, status: booking_status, attempts, lastError: last_error, preparedByName: prepared_by, coreReference: core_reference,
          disbursedCentavos: disbursed_centavos === null ? null : Number(disbursed_centavos), destination, disbursedAt: disbursed_at,
        }))(closingOf.get(a.id)!) : null,
        latestDecision: d ? { outcome: d.outcome, grade: d.grade, score: d.score, reasons: d.reasons } : null,
      };
    });
  }

  /** One stored document with its content, and whether the content still matches the hash taken when it was stored. */
  async document(id: string, docId: string, user: User) {
    const app = await this.apps.findOneBy({ id });
    if (!app) throw Errors.notFound('Application');
    if (!canView(user, app)) throw Errors.forbidden('This case is not in your queue');
    const d = await this.ds.manager.findOneBy(CaseDocument, { id: docId, applicationId: id });
    if (!d) throw Errors.notFound('Document');
    return { ...d, intact: sha256(d.content) === d.sha256 };
  }

  /** Everything the case screen needs, after the visibility check. */
  async detail(id: string, user: User) {
    const app = await this.apps.findOne({ where: { id }, relations: { applicant: true, product: true } });
    if (!app) throw Errors.notFound('Application');
    if (!canView(user, app)) throw Errors.forbidden('This case is not in your queue');
    const m = this.ds.manager;
    const [decisions, recommendations, approvals, booking, loanAccount, activities] = await Promise.all([
      m.find(DecisionRecord, { where: { applicationId: id }, order: { sequence: 'ASC' } }),
      m.find(Recommendation, { where: { applicationId: id }, order: { createdAt: 'ASC' } }),
      m.find(Approval, { where: { applicationId: id }, order: { createdAt: 'ASC' } }),
      m.findOneBy(Booking, { applicationId: id }),
      m.findOneBy(LoanAccount, { applicationId: id }),
      m.find(CaseActivity, { where: { applicationId: id }, order: { createdAt: 'ASC' } }),
    ]);
    const documents = await m.find(CaseDocument, { where: { applicationId: id }, order: { createdAt: 'ASC', seq: 'ASC' }, select: { id: true, kind: true, title: true, source: true, sha256: true, signatureRef: true, createdAt: true } });
    const schedule = loanAccount ? await m.find(ScheduleRowEntity, { where: { loanAccountId: loanAccount.id }, order: { installmentNo: 'ASC' } }) : [];
    const disbursement = loanAccount ? await m.findOneBy(Disbursement, { loanAccountId: loanAccount.id }) : null;
    // F5: collateral and committee votes of a secured case.
    const collateral = app.product?.secured ? await m.findOneBy(Collateral, { applicationId: id }) : null;
    const votes = app.product?.secured ? await m.find(CommitteeVote, { where: { applicationId: id }, order: { createdAt: 'ASC' } }) : [];
    const userIds = [...new Set([...recommendations.map((r) => r.officerId), ...approvals.map((a) => a.approverId), ...votes.map((v) => v.approverId), booking?.preparedById, booking?.checkedById].filter(Boolean))] as string[];
    const people = userIds.length ? await m.find(User, { where: { id: In(userIds) } }) : [];
    const nameOf = Object.fromEntries(people.map((p) => [p.id, p.name]));
    // Rule set parameters each decision used, so the case screen can show how the DTI and price were computed.
    const versions = [...new Set(decisions.map((d) => d.ruleSetVersion))];
    const ruleSets = versions.length ? await m.find(RuleSet, { where: { version: In(versions) } }) : [];
    const showChecklist =['APPROVED', 'READY_FOR_BOOKING', 'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED', 'DISBURSED'].includes(app.status);
    return {
      application: { ...app, sla: slaFor(app.status, app.statusChangedAt, new Date()) },
      preBookingChecklist: showChecklist ? checklistForCaseScreen(await preBookingChecklist(m, app), loanAccount?.coreReference ?? null) : null,
      decisions,
      latestDecision: decisions.at(-1) ?? null,
      ruleSets: Object.fromEntries(ruleSets.map((rs) => [rs.version, {
        affordabilityRateBp: rs.config.affordabilityRateBp,
        maxDtiPct: rs.config.knockouts.maxDtiPct,
        dtiReferPct: rs.config.referral.dtiReferPct,
        incomeMismatchPct: rs.config.referral.incomeMismatchPct,
        rateBpByGrade: rs.config.rateBpByGrade,
      }])),
      recommendations: recommendations.map((r) => ({ ...r, officerName: nameOf[r.officerId] })),
      approvals: approvals.map((a) => ({ ...a, approverName: nameOf[a.approverId] })),
      booking: booking ? { ...booking, preparedByName: nameOf[booking.preparedById], checkedByName: booking.checkedById ? nameOf[booking.checkedById] : null } : null,
      loanAccount,
      schedule,
      scheduleTotals: schedule.length
        ? {
            principalCentavos: schedule.reduce((s, r) => s + r.principalCentavos, 0),
            interestCentavos: schedule.reduce((s, r) => s + r.interestCentavos, 0),
            totalCentavos: schedule.reduce((s, r) => s + r.totalCentavos, 0),
          }
        : null,
      disbursement,
      activities,
      documents,
      collateral: collateral ? { ...collateral, ltvLimitPct: app.product?.ltvLimitPct ?? null } : null,
      committee: app.product?.secured ? { quorum: COMMITTEE_QUORUM, votes: votes.map((v) => ({ ...v, approverName: nameOf[v.approverId] })) } : null,
    };
  }
}

/** `%`, `_` and `\` in a search term match themselves, not any text (spec case-list-search). */
export const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** One OR branch per searchable column, each keeping the role's own conditions (`base`). */
export function searchWhere(base: FindOptionsWhere<Application>, q: string): FindOptionsWhere<Application>[] {
  const like = ILike(likePattern(q));
  return [
    { ...base, ref: like },
    { ...base, applicant: { fullName: like } },
    { ...base, applicant: { firstName: like } },
    { ...base, applicant: { middleName: like } },
    { ...base, applicant: { lastName: like } },
  ];
}
