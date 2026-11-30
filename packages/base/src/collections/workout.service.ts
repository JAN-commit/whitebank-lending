import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { User } from '../auth/user.entity';
import { DomainError, Errors, bigintToNumber } from '@whitebank/core';
import { formatPhp } from '@whitebank/shared';
import { CORE_SERVICING, CoreServicingPort, ExternalServiceError } from '@whitebank/contracts';
import { restructureInstallments, RESTRUCTURE_LIMITS, WRITE_OFF_MIN_DPD } from './collections-math';
import { CollectionAccount, CollectionActivity, Recovery, Restructure, WriteOff } from './collections.entity';
import { CollectionsService } from './collections.service';

type Outcome = { kind: 'ok' } | { kind: 'replayed' } | { kind: 'blocked'; accountId: string; amountCentavos: number; limitCentavos: number } | { kind: 'failed'; accountId: string; error: ExternalServiceError; bookingKey: string };

/** 409 when a booking was already sent to core for this item: the only way forward is to retry the approval. */
const bookingSent = (what: 'restructure' | 'write-off') => new DomainError(HttpStatus.CONFLICT, 'BOOKING_ALREADY_SENT',
  `This ${what} was already sent to core banking for booking and may be booked there. Retry the approval to finish it; it can no longer be rejected.`);

/**
 * Restructuring, write-off and recovery (PRD F7, LND-CLX-005 and LND-CLX-008).
 * - The borrower's restructure request is simulated (no borrower app); a collector proposes terms; an approver
 *   approves within authority (outstanding balance against their limit) and the new schedule is booked in core.
 * - Write-off: collections recommends once the account is over 90 days past due; a different user, an approver within
 *   authority, approves; core books it; recoveries are then recorded against it.
 * Core bookings are idempotent: row lock on the account, a stable booking key sent to core (which is idempotent by key),
 * unique booking key and core reference columns, and a repeat approval replays the booked result instead of booking again.
 */
@Injectable()
export class WorkoutService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly cases: CollectionsService,
    @Inject(CORE_SERVICING) private readonly core: CoreServicingPort,
  ) {}

  // ---------- restructuring ----------

  /** Simulated borrower request (stands in for the borrower app). Entered by collections, marked as simulated. */
  async requestRestructure(loanNo: string, dto: { reason: string; channel?: string }, user: User) {
    await this.ds.transaction(async (m) => {
      const acc = await this.cases.lock(m, loanNo);
      this.cases.requireStatus(acc, ['DELINQUENT'], 'request restructuring');
      if (await this.openRestructure(m, acc.id)) throw new DomainError(HttpStatus.CONFLICT, 'RESTRUCTURE_IN_PROGRESS', 'This loan already has a restructuring request in progress.');
      await this.refuseIfWriteOffOpen(m, acc.id);
      const channel = dto.channel?.trim() || 'Mobile app (simulated)';
      const r = await m.save(Restructure, m.create(Restructure, { accountId: acc.id, status: 'REQUESTED', requestReason: dto.reason.trim(), requestChannel: channel, requestedAt: new Date() }));
      await this.cases.log(m, acc.id, user, 'RESTRUCTURE_REQUESTED', { restructureId: r.id, reason: r.requestReason, channel, simulatedBorrowerRequest: true, onBehalfOf: acc.borrowerName });
    });
    return this.cases.detail(loanNo);
  }

  /** Collector proposes new terms for the approver. The installment shown is an estimate; core calculates on booking. */
  async proposeRestructure(loanNo: string, dto: { newTenorMonths: number; holidayMonths: number; note?: string }, user: User) {
    const L = RESTRUCTURE_LIMITS;
    const errors: { field: string; message: string }[] = [];
    if (dto.newTenorMonths < L.minTenorMonths || dto.newTenorMonths > L.maxTenorMonths) errors.push({ field: 'newTenorMonths', message: `The new remaining tenor must be ${L.minTenorMonths} to ${L.maxTenorMonths} months` });
    if (dto.holidayMonths < 0 || dto.holidayMonths > L.maxHolidayMonths) errors.push({ field: 'holidayMonths', message: `A payment holiday can be 0 to ${L.maxHolidayMonths} months` });
    if (errors.length) throw Errors.validation(errors);
    await this.ds.transaction(async (m) => {
      const acc = await this.cases.lock(m, loanNo);
      this.cases.requireStatus(acc, ['DELINQUENT'], 'propose restructured terms');
      await this.refuseIfWriteOffOpen(m, acc.id);
      const r = await this.openRestructure(m, acc.id);
      if (!r || r.status !== 'REQUESTED') {
        throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', r ? 'Terms were already proposed for this request. An approver must approve or reject them first.' : 'There is no restructuring request from the borrower to propose terms for.');
      }
      const est = restructureInstallments(acc.outstandingCentavos, dto.newTenorMonths);
      Object.assign(r, {
        status: 'PROPOSED', newTenorMonths: dto.newTenorMonths, holidayMonths: dto.holidayMonths, outstandingCentavos: acc.outstandingCentavos,
        estInstallmentCentavos: est.regularCentavos, proposalNote: dto.note?.trim() || null, proposedById: user.id, proposedByName: user.name, proposedAt: new Date(),
      });
      await m.save(Restructure, r);
      await this.cases.log(m, acc.id, user, 'RESTRUCTURE_PROPOSED', {
        restructureId: r.id, newTenorMonths: dto.newTenorMonths, holidayMonths: dto.holidayMonths, outstandingCentavos: acc.outstandingCentavos, estInstallmentCentavos: est.regularCentavos, note: r.proposalNote,
      });
    });
    return this.cases.detail(loanNo);
  }

  /** Approver approves within authority; the restructure is booked in core in the same step. Safe to repeat. */
  async approveRestructure(loanNo: string, dto: { note?: string }, approver: User) {
    const outcome: Outcome = await this.ds.transaction(async (m): Promise<Outcome> => {
      const acc = await this.cases.lock(m, loanNo);
      const r = await m.findOne(Restructure, { where: { accountId: acc.id, status: In(['PROPOSED', 'BOOKED']) }, order: { createdAt: 'DESC' } });
      if (r?.status === 'BOOKED') return { kind: 'replayed' };
      if (!r) throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', 'There are no proposed restructured terms waiting for approval on this loan.');
      // Review fix: the account must still be delinquent (not written off or already restructured), checked after the lock.
      this.cases.requireStatus(acc, ['DELINQUENT'], 'approve a restructure');
      if (r.proposedById === approver.id) throw Errors.makerChecker('You proposed these terms, so another user must approve them');
      // Authority and booking use the balance as it is now; the feed may have moved it since the proposal.
      // Once a booking was attempted (bookingKey set), core may already hold it (timeout after booking), so a retry
      // keeps the amount sent then and core and lending can never disagree.
      // The row's figure is replaced by the first booking attempt, so a retry reads the proposed one from history.
      const proposedOutstanding = r.bookingKey
        ? await this.amountWhen(m, acc.id, 'RESTRUCTURE_PROPOSED', 'restructureId', r.id, 'outstandingCentavos', r.outstandingCentavos!)
        : r.outstandingCentavos!;
      const amount = r.bookingKey ? r.outstandingCentavos! : acc.outstandingCentavos;
      r.outstandingCentavos = amount;
      const limit = approver.authorityLimitCentavos ?? 0;
      if (amount > limit) return { kind: 'blocked', accountId: acc.id, amountCentavos: amount, limitCentavos: limit };

      r.bookingKey ??= `RSB-${acc.loanNo}-${r.id.slice(0, 8)}`;
      await m.save(Restructure, r);
      let booked;
      try {
        booked = await this.core.bookRestructure({
          idempotencyKey: r.bookingKey, loanNo: acc.loanNo, outstandingCentavos: amount, newTenorMonths: r.newTenorMonths!, holidayMonths: r.holidayMonths!, startDate: await this.cases.today(),
        });
      } catch (e) {
        if (e instanceof ExternalServiceError) return { kind: 'failed', accountId: acc.id, error: e, bookingKey: r.bookingKey };
        throw e;
      }
      const now = new Date();
      Object.assign(r, {
        status: 'BOOKED', decidedById: approver.id, decidedByName: approver.name, approverLimitCentavos: limit, decidedAt: now, decisionNote: dto.note?.trim() || null,
        coreReference: booked.coreReference, newInstallmentCentavos: booked.regularInstallmentCentavos, firstDueDate: booked.firstDueDate, bookedAt: now,
      });
      await m.save(Restructure, r);
      const before = { daysPastDue: acc.daysPastDue, bucket: acc.bucket, overdueCentavos: acc.overdueCentavos };
      Object.assign(acc, { status: 'RESTRUCTURED', daysPastDue: 0, bucket: 'Current', overdueCentavos: 0, nextAction: `Restructured: first payment due ${booked.firstDueDate}` });
      await m.save(CollectionAccount, acc);
      await this.cases.log(m, acc.id, approver, 'RESTRUCTURE_APPROVED', { restructureId: r.id, outstandingCentavos: r.outstandingCentavos, proposedOutstandingCentavos: proposedOutstanding, limitCentavos: limit, note: r.decisionNote });
      await this.cases.log(m, acc.id, approver, 'RESTRUCTURE_BOOKED', {
        restructureId: r.id, bookingKey: r.bookingKey, coreReference: booked.coreReference, recoveredExistingCoreBooking: booked.alreadyExisted,
        regularInstallmentCentavos: booked.regularInstallmentCentavos, lastInstallmentCentavos: booked.lastInstallmentCentavos, firstDueDate: booked.firstDueDate, before,
      });
      return { kind: 'ok' };
    });
    await this.afterApproval(outcome, approver, 'restructure', 'RESTRUCTURE_APPROVAL_BLOCKED_AUTHORITY', 'RESTRUCTURE_BOOKING_FAILED', 'The terms stay proposed');
    return { ...(await this.cases.detail(loanNo)), replayed: outcome.kind === 'replayed' };
  }

  async rejectRestructure(loanNo: string, dto: { note: string }, approver: User) {
    await this.ds.transaction(async (m) => {
      const acc = await this.cases.lock(m, loanNo);
      const r = await this.openRestructure(m, acc.id);
      if (!r || r.status !== 'PROPOSED') throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', 'There are no proposed restructured terms waiting for approval on this loan.');
      // A booking attempt that timed out may already be booked in core; rejecting now would leave lending and core
      // apart and let a new request book a second time. Only a retried approval may finish it.
      if (r.bookingKey) throw bookingSent('restructure');
      Object.assign(r, { status: 'REJECTED', decidedById: approver.id, decidedByName: approver.name, approverLimitCentavos: approver.authorityLimitCentavos, decidedAt: new Date(), decisionNote: dto.note.trim() });
      await m.save(Restructure, r);
      await this.cases.log(m, acc.id, approver, 'RESTRUCTURE_REJECTED', { restructureId: r.id, note: r.decisionNote });
    });
    return this.cases.detail(loanNo);
  }

  // ---------- write-off and recovery ----------

  async recommendWriteOff(loanNo: string, dto: { justification: string }, user: User) {
    await this.ds.transaction(async (m) => {
      const acc = await this.cases.lock(m, loanNo);
      this.cases.requireStatus(acc, ['DELINQUENT'], 'recommend a write-off');
      if (acc.daysPastDue < WRITE_OFF_MIN_DPD) {
        throw new DomainError(HttpStatus.CONFLICT, 'WRITE_OFF_NOT_ELIGIBLE', `Write-off can be recommended only for accounts more than 90 days past due. This loan is ${acc.daysPastDue} days past due.`);
      }
      if (await m.findOneBy(WriteOff, { accountId: acc.id, status: In(['RECOMMENDED', 'WRITTEN_OFF']) })) {
        throw new DomainError(HttpStatus.CONFLICT, 'WRITE_OFF_IN_PROGRESS', 'A write-off is already recommended for this loan.');
      }
      const open = await this.openRestructure(m, acc.id);
      if (open) {
        throw new DomainError(HttpStatus.CONFLICT, 'RESTRUCTURE_IN_PROGRESS', open.bookingKey
          ? 'This loan has restructured terms already sent to core banking. Retry their approval to finish them before recommending a write-off.'
          : 'This loan has a restructuring request in progress. Reject it before recommending a write-off.');
      }
      const wo = await m.save(WriteOff, m.create(WriteOff, {
        accountId: acc.id, status: 'RECOMMENDED', amountCentavos: acc.outstandingCentavos, daysPastDue: acc.daysPastDue, justification: dto.justification.trim(),
        recommendedById: user.id, recommendedByName: user.name, recommendedAt: new Date(),
      }));
      await this.cases.log(m, acc.id, user, 'WRITE_OFF_RECOMMENDED', { writeOffId: wo.id, amountCentavos: wo.amountCentavos, daysPastDue: wo.daysPastDue, justification: wo.justification });
    });
    return this.cases.detail(loanNo);
  }

  async approveWriteOff(loanNo: string, dto: { note?: string }, approver: User) {
    const outcome: Outcome = await this.ds.transaction(async (m): Promise<Outcome> => {
      const acc = await this.cases.lock(m, loanNo);
      const wo = await m.findOneBy(WriteOff, { accountId: acc.id, status: In(['RECOMMENDED', 'WRITTEN_OFF']) });
      if (wo?.status === 'WRITTEN_OFF') return { kind: 'replayed' };
      if (!wo) throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', 'There is no write-off recommendation waiting for approval on this loan.');
      this.cases.requireStatus(acc, ['DELINQUENT'], 'approve a write-off');
      if (wo.recommendedById === approver.id) throw Errors.makerChecker('You recommended this write-off, so another user must approve it');
      // Write off the balance as it is now, and check authority against it. A retry after a booking attempt keeps
      // the amount already sent to core (see approveRestructure).
      const recommendedAmount = wo.bookingKey
        ? await this.amountWhen(m, acc.id, 'WRITE_OFF_RECOMMENDED', 'writeOffId', wo.id, 'amountCentavos', wo.amountCentavos)
        : wo.amountCentavos;
      if (!wo.bookingKey) wo.amountCentavos = acc.outstandingCentavos;
      const limit = approver.authorityLimitCentavos ?? 0;
      if (wo.amountCentavos > limit) return { kind: 'blocked', accountId: acc.id, amountCentavos: wo.amountCentavos, limitCentavos: limit };

      wo.bookingKey ??= `WOB-${acc.loanNo}-${wo.id.slice(0, 8)}`;
      await m.save(WriteOff, wo);
      let booked;
      try {
        booked = await this.core.bookWriteOff({ idempotencyKey: wo.bookingKey, loanNo: acc.loanNo, amountCentavos: wo.amountCentavos });
      } catch (e) {
        if (e instanceof ExternalServiceError) return { kind: 'failed', accountId: acc.id, error: e, bookingKey: wo.bookingKey };
        throw e;
      }
      const now = new Date();
      Object.assign(wo, { status: 'WRITTEN_OFF', decidedById: approver.id, decidedByName: approver.name, approverLimitCentavos: limit, decidedAt: now, decisionNote: dto.note?.trim() || null, coreReference: booked.coreReference, writtenOffAt: now });
      await m.save(WriteOff, wo);
      Object.assign(acc, { status: 'WRITTEN_OFF', nextAction: 'Recovery tracking' });
      await m.save(CollectionAccount, acc);
      await this.cases.log(m, acc.id, approver, 'WRITE_OFF_APPROVED', { writeOffId: wo.id, amountCentavos: wo.amountCentavos, recommendedAmountCentavos: recommendedAmount, limitCentavos: limit, note: wo.decisionNote });
      await this.cases.log(m, acc.id, approver, 'WRITE_OFF_BOOKED', { writeOffId: wo.id, bookingKey: wo.bookingKey, coreReference: booked.coreReference, recoveredExistingCoreBooking: booked.alreadyExisted });
      return { kind: 'ok' };
    });
    await this.afterApproval(outcome, approver, 'write-off', 'WRITE_OFF_APPROVAL_BLOCKED_AUTHORITY', 'WRITE_OFF_BOOKING_FAILED', 'The recommendation stays open');
    return { ...(await this.cases.detail(loanNo)), replayed: outcome.kind === 'replayed' };
  }

  async rejectWriteOff(loanNo: string, dto: { note: string }, approver: User) {
    await this.ds.transaction(async (m) => {
      const acc = await this.cases.lock(m, loanNo);
      const wo = await m.findOneBy(WriteOff, { accountId: acc.id, status: 'RECOMMENDED' });
      if (!wo) throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', 'There is no write-off recommendation waiting for approval on this loan.');
      if (wo.bookingKey) throw bookingSent('write-off');
      Object.assign(wo, { status: 'REJECTED', decidedById: approver.id, decidedByName: approver.name, approverLimitCentavos: approver.authorityLimitCentavos, decidedAt: new Date(), decisionNote: dto.note.trim() });
      await m.save(WriteOff, wo);
      await this.cases.log(m, acc.id, approver, 'WRITE_OFF_REJECTED', { writeOffId: wo.id, note: wo.decisionNote });
    });
    return this.cases.detail(loanNo);
  }

  /** Money received after write-off. Cannot exceed what is still unrecovered. */
  async recordRecovery(loanNo: string, dto: { amountCentavos: number; note?: string; idempotencyKey: string }, user: User) {
    await this.ds.transaction(async (m) => {
      const acc = await this.cases.lock(m, loanNo);
      // Review fix: a retry with the same key replays instead of recording the payment twice; a different body is refused.
      const prior = await m.findOneBy(Recovery, { idempotencyKey: dto.idempotencyKey });
      if (prior) {
        if (prior.accountId !== acc.id || prior.amountCentavos !== dto.amountCentavos) {
          throw new DomainError(HttpStatus.UNPROCESSABLE_ENTITY, 'IDEMPOTENCY_KEY_REUSED', 'This request key was already used for a different recovery.');
        }
        return;
      }
      const wo = await m.findOneBy(WriteOff, { accountId: acc.id, status: 'WRITTEN_OFF' });
      if (!wo) throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', 'Recoveries can be recorded only after the loan is written off.');
      const [{ total }] = await m.query(`SELECT coalesce(sum(amount_centavos), 0)::text AS total FROM recoveries WHERE write_off_id = $1`, [wo.id]);
      const remaining = wo.amountCentavos - bigintToNumber.from(total)!;
      if (dto.amountCentavos > remaining) {
        throw Errors.validation([{ field: 'amountCentavos', message: `The recovery cannot be more than the unrecovered balance of ${formatPhp(remaining)}` }]);
      }
      const rec = await m.save(Recovery, m.create(Recovery, {
        writeOffId: wo.id, accountId: acc.id, amountCentavos: dto.amountCentavos, idempotencyKey: dto.idempotencyKey, receivedOn: await this.cases.today(), note: dto.note?.trim() || null, recordedById: user.id, recordedByName: user.name,
      }));
      await this.cases.log(m, acc.id, user, 'RECOVERY_RECORDED', { recoveryId: rec.id, amountCentavos: dto.amountCentavos, totalRecoveredCentavos: bigintToNumber.from(total)! + dto.amountCentavos, note: rec.note });
    });
    return this.cases.detail(loanNo);
  }

  // ---------- lists ----------

  /** Restructuring screen: every request with its proposal and decision, newest first. */
  async listRestructures() {
    const rows = await this.ds.manager.find(Restructure, { order: { createdAt: 'DESC' } });
    const accounts = await this.accountsById(rows.map((r) => r.accountId));
    return rows.map((r) => ({ ...r, loanNo: accounts.get(r.accountId)!.loanNo, borrowerName: accounts.get(r.accountId)!.borrowerName, accountOutstandingCentavos: accounts.get(r.accountId)!.outstandingCentavos }));
  }

  /** Write-off screen: accounts over 90 days past due or with a write-off, with recovered totals. */
  async listWriteOffs() {
    const rows: { id: string }[] = await this.ds.query(
      `SELECT id FROM collection_accounts WHERE (status = 'DELINQUENT' AND days_past_due >= $1) OR id IN (SELECT account_id FROM write_offs) ORDER BY days_past_due DESC, loan_no`, [WRITE_OFF_MIN_DPD]);
    const accounts = await this.accountsById(rows.map((r) => r.id));
    const wos = rows.length ? await this.ds.manager.find(WriteOff, { where: { accountId: In(rows.map((r) => r.id)) }, order: { createdAt: 'DESC' } }) : [];
    const rec: { account_id: string; total: string }[] = rows.length
      ? await this.ds.query(`SELECT account_id, sum(amount_centavos)::text AS total FROM recoveries WHERE account_id = ANY($1) GROUP BY account_id`, [rows.map((r) => r.id)]) : [];
    return rows.map(({ id }) => {
      const a = accounts.get(id)!;
      const wo = wos.find((w) => w.accountId === id) ?? null;
      return {
        loanNo: a.loanNo, borrowerName: a.borrowerName, status: a.status, daysPastDue: a.daysPastDue, outstandingCentavos: a.outstandingCentavos,
        writeOff: wo, recoveredCentavos: Number(rec.find((x) => x.account_id === id)?.total ?? 0),
      };
    });
  }

  // ---------- helpers ----------

  private async refuseIfWriteOffOpen(m: EntityManager, accountId: string) {
    if (await m.findOneBy(WriteOff, { accountId, status: 'RECOMMENDED' })) {
      throw new DomainError(HttpStatus.CONFLICT, 'WRITE_OFF_IN_PROGRESS', 'A write-off is recommended for this loan. Reject it before restructuring.');
    }
  }

  /** An amount as logged when the item was proposed or recommended (the activity row is never changed afterwards). */
  private async amountWhen(m: EntityManager, accountId: string, action: 'RESTRUCTURE_PROPOSED' | 'WRITE_OFF_RECOMMENDED', idKey: 'restructureId' | 'writeOffId', id: string, field: 'outstandingCentavos' | 'amountCentavos', fallback: number): Promise<number> {
    const row = await m.getRepository(CollectionActivity).createQueryBuilder('a')
      .where('a.accountId = :accountId AND a.action = :action', { accountId, action })
      .andWhere(`a.details ->> '${idKey}' = :id`, { id })
      .orderBy('a.createdAt', 'DESC').getOne();
    const v = row?.details[field];
    return typeof v === 'number' ? v : fallback;
  }

  private openRestructure(m: EntityManager, accountId: string) {
    return m.findOneBy(Restructure, { accountId, status: In(['REQUESTED', 'PROPOSED']) });
  }

  private async accountsById(ids: string[]) {
    const list = ids.length ? await this.ds.manager.findBy(CollectionAccount, { id: In(ids) }) : [];
    return new Map(list.map((a) => [a.id, a]));
  }

  /** Blocked approvals and failed core calls are recorded in their own transaction, then reported. */
  private async afterApproval(outcome: Outcome, approver: User, what: string, blockedAction: string, failedAction: string, stays: string) {
    if (outcome.kind === 'blocked') {
      await this.ds.transaction((m) => this.cases.log(m, outcome.accountId, approver, blockedAction, { amountCentavos: outcome.amountCentavos, limitCentavos: outcome.limitCentavos }));
      throw new DomainError(HttpStatus.FORBIDDEN, 'AUTHORITY_LIMIT_EXCEEDED',
        `The outstanding balance of ${formatPhp(outcome.amountCentavos)} is above your approval authority of ${formatPhp(outcome.limitCentavos)}. An approver with a higher limit must approve this ${what}.`,
        { amountCentavos: outcome.amountCentavos, limitCentavos: outcome.limitCentavos });
    }
    if (outcome.kind === 'failed') {
      await this.ds.transaction((m) => this.cases.log(m, outcome.accountId, approver, failedAction, { error: outcome.error.message, bookingKey: outcome.bookingKey }));
      throw new DomainError(HttpStatus.SERVICE_UNAVAILABLE, 'EXTERNAL_SERVICE_UNAVAILABLE',
        `${outcome.error.message} ${stays} and it is safe to retry: the retry reuses booking key ${outcome.bookingKey}, so core cannot book it twice.`,
        { service: outcome.error.service, kind: outcome.error.kind, retryable: true, bookingKey: outcome.bookingKey });
    }
  }
}
