import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { Application } from '../applications/application.entity';
import { canView, CaseService, manilaToday } from '../applications/case.service';
import { User } from '../auth/user.entity';
import { Applicant } from '../catalog/applicant.entity';
import { Collateral } from '../collateral/collateral.entity';
import { DomainError, Errors } from '@whitebank/core';
import { CORE_BANKING, CoreBankingPort, DISBURSEMENT, DisbursementPort, ExternalServiceError } from '@whitebank/contracts';
import { Booking } from './booking.entity';
import { Disbursement } from './disbursement.entity';
import { IdempotencyKey } from './idempotency-key.entity';
import { LoanAccount } from './loan-account.entity';
import { ScheduleRowEntity } from './schedule-row.entity';
import { preBookingChecklist } from './pre-booking-checklist';

const SCOPE = 'booking.confirm';
/** Where a personal loan is paid out (simulated). A home loan goes to the developer account on its collateral (F5). */
const PAYOUT_DESTINATION = 'Borrower settlement account (simulated)';

async function payoutDestination(m: EntityManager, applicationId: string): Promise<string> {
  return (await m.findOneBy(Collateral, { applicationId }))?.developerAccount ?? PAYOUT_DESTINATION;
}

/**
 * Booking with maker-checker (any other loan ops user is the checker, PRD 4.1) and duplicate protection. Layers:
 * 1. Row lock on the application: concurrent confirms run one at a time.
 * 2. Idempotency-Key: a repeated request with the same key replays the stored response.
 * 3. State check: an already booked/disbursed case cannot be booked again.
 * 4. A stable booking key sent to core banking and disbursement, which are idempotent by key, so a retry after
 *    a timeout finds the loan/payout that was already made instead of making a second one.
 * 5. Unique constraints: one booking, one loan account, one disbursement per application.
 */
@Injectable()
export class BookingService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly cases: CaseService,
    @Inject(CORE_BANKING) private readonly core: CoreBankingPort,
    @Inject(DISBURSEMENT) private readonly payouts: DisbursementPort,
  ) {}

  /** Maker: loan ops prepares the booking after the pre-booking checks. */
  async prepare(id: string, maker: User) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['READY_FOR_BOOKING'], 'prepare booking');
      const checklist = await preBookingChecklist(m, app);
      const failed = checklist.filter((c) => !c.passed);
      if (failed.length) {
        throw new DomainError(HttpStatus.CONFLICT, 'PRE_BOOKING_CHECK_FAILED', `Pre-booking checklist not met: ${failed.map((c) => c.label).join('; ')}`, { failed });
      }
      const booking = await m.save(Booking, m.create(Booking, { applicationId: id, bookingKey: `BK-${app.ref}`, preparedById: maker.id, status: 'PENDING_CHECK' }));
      await this.cases.transition(m, app, 'BOOKING_PENDING_CHECK', maker, 'BOOKING_PREPARED', {
        checklist: checklist.map((c) => c.id),
        payoutDestination: await payoutDestination(m, id),
        bookingKey: booking.bookingKey, principalCentavos: app.approvedAmountCentavos, tenorMonths: app.approvedTenorMonths, rateBpMonthly: app.approvedRateBpMonthly,
        ...(app.approvedAnnualRateBp != null ? { annualRateBp: app.approvedAnnualRateBp } : {}),
      });
      return booking;
    });
  }

  /**
   * Checker: a loan ops user who did not prepare the booking confirms; this books in core and disburses. Also the retry
   * path. Order (merge-loan-ops-roles D3): header, lock, maker-checker, case visibility, then replay, already booked, state.
   * Both refusals come before the replay, so a refused caller never gets a stored booking response.
   */
  async confirm(id: string, checker: User, idempotencyKey: string | undefined) {
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      throw Errors.validation([{ field: 'Idempotency-Key', message: 'Header Idempotency-Key (8-128 characters) is required' }]);
    }
    const requestHash = createHash('sha256').update(`${SCOPE}:${id}`).digest('hex');

    const outcome = await this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      const booking = await m.findOneBy(Booking, { applicationId: id });
      this.refuseChecker(app, booking, checker);
      const prior = await m.findOneBy(IdempotencyKey, { key: idempotencyKey });
      if (prior) {
        if (prior.scope !== SCOPE || prior.requestHash !== requestHash) {
          throw new DomainError(HttpStatus.UNPROCESSABLE_ENTITY, 'IDEMPOTENCY_KEY_REUSED', 'This Idempotency-Key was already used for a different request');
        }
        return { kind: 'ok' as const, body: { ...(prior.response as object), replayed: true } };
      }
      if (app.status === 'DISBURSED') {
        const loan = await m.findOneBy(LoanAccount, { applicationId: id });
        throw new DomainError(HttpStatus.CONFLICT, 'ALREADY_BOOKED', `This loan is already booked (${loan?.coreReference}) and disbursed`, { coreReference: loan?.coreReference });
      }
      this.cases.requireStatus(app, ['BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED'], 'confirm booking');
      if (!booking) throw Errors.notFound('Booking');

      booking.checkedById = checker.id;
      booking.attempts += 1;
      try {
        await this.bookAndDisburse(m, app, booking, checker);
        const body = await this.summary(m, app.id);
        await m.insert(IdempotencyKey, { key: idempotencyKey, scope: SCOPE, requestHash, responseStatus: 200, response: body });
        return { kind: 'ok' as const, body: { ...body, replayed: false } };
      } catch (e) {
        if (!(e instanceof ExternalServiceError)) throw e;
        booking.lastError = e.message;
        const hasLoan = !!(await m.findOneBy(LoanAccount, { applicationId: id }));
        booking.status = hasLoan ? 'BOOKED' : 'FAILED';
        await m.save(Booking, booking);
        if (hasLoan) await this.cases.log(m, id, checker, 'DISBURSEMENT_FAILED', { error: e.message, attempt: booking.attempts });
        else await this.cases.transition(m, app, 'BOOKING_FAILED', checker, 'BOOKING_FAILED', { error: e.message, attempt: booking.attempts, bookingKey: booking.bookingKey });
        return { kind: 'failed' as const, error: e, bookingKey: booking.bookingKey };
      }
    });

    if (outcome.kind === 'failed') {
      throw new DomainError(HttpStatus.BAD_GATEWAY, 'BOOKING_FAILED',
        `${outcome.error.message} Nothing was duplicated, and it is safe to retry: the retry reuses booking key ${outcome.bookingKey}, so no second loan or payout can be created.`,
        { service: outcome.error.service, kind: outcome.error.kind, retryable: true });
    }
    return outcome.body;
  }

  /**
   * Design D3 of merge-loan-ops-roles, in this order: maker-checker (403 MAKER_CHECKER), then case visibility (404 when
   * loan ops cannot see the case). Neither writes a case activity row: nothing changed.
   */
  private refuseChecker(app: Application, booking: Booking | null, checker: User): void {
    if (booking && booking.preparedById === checker.id) {
      throw Errors.makerChecker('You prepared this booking, so another loan operations user must confirm it');
    }
    if (!canView(checker, app)) throw Errors.notFound('Application');
  }

  private async bookAndDisburse(m: EntityManager, app: Application, booking: Booking, checker: User) {
    let loan = await m.findOneBy(LoanAccount, { applicationId: app.id });
    if (!loan) {
      const applicant = await m.findOneByOrFail(Applicant, { id: app.applicantId });
      const bookingDate = manilaToday();
      const res = await this.core.createLoan({
        idempotencyKey: booking.bookingKey, applicationRef: app.ref, borrowerName: applicant.fullName,
        principalCentavos: app.approvedAmountCentavos!, rateBpMonthly: app.approvedRateBpMonthly ?? 0, tenorMonths: app.approvedTenorMonths!, bookingDate,
        // F5: a secured loan books on an amortizing schedule at its annual rate (ADR-001 R3a).
        ...(app.approvedAnnualRateBp != null ? { pricingMethod: 'AMORTIZING' as const, annualRateBp: app.approvedAnnualRateBp } : {}),
      });
      // Agreement check: the schedule from core must reconcile to principal + interest before we accept it.
      const sumP = res.schedule.reduce((s, r) => s + r.principalCentavos, 0);
      const sumI = res.schedule.reduce((s, r) => s + r.interestCentavos, 0);
      if (sumP !== app.approvedAmountCentavos || sumI !== res.totalInterestCentavos || res.schedule.length !== app.approvedTenorMonths) {
        throw new DomainError(HttpStatus.BAD_GATEWAY, 'SCHEDULE_MISMATCH', 'Core banking schedule does not reconcile with the approved terms');
      }
      loan = await m.save(LoanAccount, m.create(LoanAccount, {
        applicationId: app.id, coreReference: res.coreReference, principalCentavos: app.approvedAmountCentavos!, totalInterestCentavos: res.totalInterestCentavos,
        // Exactly one rate is stored (DB check): the annual rate for an amortizing loan, else the monthly add-on rate.
        rateBpMonthly: app.approvedAnnualRateBp != null ? null : app.approvedRateBpMonthly!, rateBpAnnual: app.approvedAnnualRateBp ?? null,
        tenorMonths: app.approvedTenorMonths!, bookingDate, bookedAt: new Date(),
      }));
      await m.insert(ScheduleRowEntity, res.schedule.map((r) => ({ loanAccountId: loan!.id, ...r })));
      booking.status = 'BOOKED';
      await m.save(Booking, booking);
      await this.cases.transition(m, app, 'BOOKED', checker, 'LOAN_BOOKED', {
        coreReference: res.coreReference, recoveredExistingCoreLoan: res.alreadyExisted, attempt: booking.attempts, totalInterestCentavos: res.totalInterestCentavos,
      });
    }

    if (!(await m.findOneBy(Disbursement, { loanAccountId: loan.id }))) {
      const destination = await payoutDestination(m, app.id);
      const res = await this.payouts.disburse({ idempotencyKey: `DS-${booking.bookingKey}`, coreReference: loan.coreReference, amountCentavos: loan.principalCentavos, destination });
      await m.insert(Disbursement, { loanAccountId: loan.id, amountCentavos: loan.principalCentavos, externalReference: res.externalReference, destination, disbursedAt: new Date() });
      booking.status = 'DISBURSED';
      booking.lastError = null;
      await m.save(Booking, booking);
      await this.cases.transition(m, app, 'DISBURSED', checker, 'LOAN_DISBURSED', { externalReference: res.externalReference, amountCentavos: loan.principalCentavos, recoveredExistingPayout: res.alreadyExisted });
    }
  }

  private async summary(m: EntityManager, applicationId: string) {
    const app = await m.findOneByOrFail(Application, { id: applicationId });
    const loan = await m.findOneByOrFail(LoanAccount, { applicationId });
    const disb = await m.findOneBy(Disbursement, { loanAccountId: loan.id });
    const rows = await m.countBy(ScheduleRowEntity, { loanAccountId: loan.id });
    return {
      applicationRef: app.ref, status: app.status,
      loanAccount: { id: loan.id, coreReference: loan.coreReference, principalCentavos: loan.principalCentavos, totalInterestCentavos: loan.totalInterestCentavos, tenorMonths: loan.tenorMonths, scheduleRows: rows },
      disbursement: disb ? { externalReference: disb.externalReference, amountCentavos: disb.amountCentavos } : null,
    };
  }
}
