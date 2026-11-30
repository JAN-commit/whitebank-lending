import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { Actor } from '../applications/case.service';
import { User } from '../auth/user.entity';
import { DomainError, Errors, humanize } from '@whitebank/core';
import { formatPhp } from '@whitebank/shared';
import { DELINQUENCY_FEED, DelinquencyFeedPort } from '@whitebank/contracts';
import { CollectionsClock } from './collections-clock';
import { addDays, bucketOf, DPD_BUCKETS, WRITE_OFF_MIN_DPD } from './collections-math';
import {
  AccountStatus, CallOutcome, CollectionAccount, CollectionActivity, CollectionContact, CollectionFeedRun, CollectionPromise, Recovery, Restructure, WriteOff,
} from './collections.entity';
import { callBlockReason, CONTACT_RULES, manilaParts } from './contact-rules';

export const OUTCOME_LABEL: Record<CallOutcome, string> = {
  SPOKE_TO_BORROWER: 'spoke to borrower', NO_ANSWER: 'no answer', WRONG_NUMBER: 'wrong number', REFUSED_TO_PAY: 'refused to pay',
};
export const PROMISE_MAX_DAYS_AHEAD = 30;

/**
 * Collection cases (PRD F7, LND-CLX-001/004/007): imports the core delinquency feed, lists the collector queue,
 * logs calls under the contact rules and records promises to pay. Every change writes an activity row in the same
 * transaction.
 */
@Injectable()
export class CollectionsService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @Inject(DELINQUENCY_FEED) private readonly feed: DelinquencyFeedPort,
    readonly clock: CollectionsClock,
  ) {}

  /** Today's date in Manila on the collections clock (YYYY-MM-DD). */
  async today() {
    return manilaParts(await this.clock.now()).date;
  }

  async log(m: EntityManager, accountId: string, actor: Actor, action: string, details: Record<string, unknown> = {}) {
    await m.insert(CollectionActivity, {
      accountId,
      actorId: actor === 'SYSTEM' ? null : actor.id,
      actorName: actor === 'SYSTEM' ? 'System' : actor.name,
      actorRole: actor === 'SYSTEM' ? 'SYSTEM' : actor.role,
      action,
      details: details as never,
    });
  }

  /** SELECT ... FOR UPDATE on the collection case, so concurrent actions on one loan run one after another. */
  async lock(m: EntityManager, loanNo: string): Promise<CollectionAccount> {
    const acc = await m.findOne(CollectionAccount, { where: { loanNo }, lock: { mode: 'pessimistic_write' } });
    if (!acc) throw Errors.notFound('Loan');
    return acc;
  }

  requireStatus(acc: CollectionAccount, allowed: AccountStatus[], action: string) {
    if (!allowed.includes(acc.status)) {
      throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', `You cannot ${action} because this loan is ${humanize(acc.status)}.`, { currentStatus: acc.status });
    }
  }

  /**
   * Imports today's delinquency feed. The feed is read before any write, so an outage or timeout creates nothing
   * (the ExternalServiceError becomes a retryable 503). Re-running on the same day updates figures without
   * duplicating accounts or history. Only delinquent accounts are updated; restructured or written-off ones keep
   * their state.
   */
  async runFeed(user: User) {
    const asOf = await this.today();
    const feed = await this.feed.fetchDaily(asOf);
    return this.ds.transaction(async (m) => {
      let created = 0;
      for (const l of feed.loans) {
        const bucket = bucketOf(l.daysPastDue);
        let acc = await m.findOne(CollectionAccount, { where: { loanNo: l.loanNo }, lock: { mode: 'pessimistic_write' } });
        const figures = {
          borrowerName: l.borrowerName, productCode: l.productCode, principalCentavos: l.principalCentavos, outstandingCentavos: l.outstandingCentavos,
          overdueCentavos: l.overdueCentavos, daysPastDue: l.daysPastDue, bucket, phoneMasked: l.phoneMasked, strategy: l.strategy, feedRef: feed.feedRef, feedAsOf: feed.asOfDate,
        };
        if (!acc) {
          acc = await m.save(CollectionAccount, m.create(CollectionAccount, { ...figures, loanNo: l.loanNo, nextAction: l.nextAction, status: 'DELINQUENT' }));
          created++;
          await this.log(m, acc.id, 'SYSTEM', 'FEED_PLACED', { feedRef: feed.feedRef, asOfDate: feed.asOfDate, daysPastDue: l.daysPastDue, bucket, overdueCentavos: l.overdueCentavos, strategy: l.strategy, runBy: user.name });
          for (const h of l.history) {
            await m.insert(CollectionContact, {
              accountId: acc.id, channel: h.channel, outcome: null, summary: h.text, note: null, byName: h.by, byUserId: null, automated: h.automated,
              contactedAt: new Date(h.at), contactDate: manilaParts(new Date(h.at)).date,
            });
            if (h.promise) await m.insert(CollectionPromise, { accountId: acc.id, amountCentavos: h.promise.amountCentavos, promisedDate: h.promise.promisedDate, status: 'OPEN', byName: h.by, byUserId: null });
          }
          continue;
        }
        if (acc.status !== 'DELINQUENT') continue;
        // Balances drive authority checks and the write-off amount, so a balance change is logged as well as DPD.
        const before = { daysPastDue: acc.daysPastDue, bucket: acc.bucket, outstandingCentavos: acc.outstandingCentavos, overdueCentavos: acc.overdueCentavos };
        Object.assign(acc, figures);
        await m.save(CollectionAccount, acc);
        const after = { daysPastDue: acc.daysPastDue, bucket: acc.bucket, outstandingCentavos: acc.outstandingCentavos, overdueCentavos: acc.overdueCentavos };
        if ((Object.keys(before) as (keyof typeof before)[]).some((k) => before[k] !== after[k])) {
          await this.log(m, acc.id, 'SYSTEM', 'FEED_UPDATED', { feedRef: feed.feedRef, from: before, to: after });
        }
      }
      const run = await m.save(CollectionFeedRun, m.create(CollectionFeedRun, { feedRef: feed.feedRef, asOfDate: feed.asOfDate, accountsInFeed: feed.loans.length, newAccounts: created, runById: user.id, runByName: user.name }));
      return { feedRef: run.feedRef, asOfDate: run.asOfDate, accountsInFeed: run.accountsInFeed, newAccounts: run.newAccounts, runAt: run.createdAt, runByName: run.runByName };
    });
  }

  async lastFeedRun() {
    const [run] = await this.ds.manager.find(CollectionFeedRun, { order: { createdAt: 'DESC' }, take: 1 });
    return run ? { feedRef: run.feedRef, asOfDate: run.asOfDate, accountsInFeed: run.accountsInFeed, newAccounts: run.newAccounts, runAt: run.createdAt, runByName: run.runByName } : null;
  }

  /** Delinquent accounts with what the collector queue shows: last contact, current promise (and whether it is broken), calls today. */
  async queue(bucket?: string) {
    const where: Record<string, unknown> = { status: 'DELINQUENT' };
    if (bucket) where.bucket = bucket;
    const accounts = await this.ds.manager.find(CollectionAccount, { where, order: { daysPastDue: 'ASC', loanNo: 'ASC' } });
    return this.decorate(accounts);
  }

  private async decorate(accounts: CollectionAccount[]) {
    if (!accounts.length) return [];
    const ids = accounts.map((a) => a.id);
    const today = await this.today();
    const last: { account_id: string; summary: string; contacted_at: Date; by_name: string }[] = await this.ds.query(
      `SELECT DISTINCT ON (account_id) account_id, summary, contacted_at, by_name FROM collection_contacts WHERE account_id = ANY($1) ORDER BY account_id, contacted_at DESC`, [ids]);
    const calls: { account_id: string; n: number }[] = await this.ds.query(
      `SELECT account_id, count(*)::int AS n FROM collection_contacts WHERE account_id = ANY($1) AND channel = 'CALL' AND automated = false AND contact_date = $2 GROUP BY account_id`, [ids, today]);
    const promises = await this.ds.manager.find(CollectionPromise, { where: { accountId: In(ids), status: 'OPEN' } });
    const rs = await this.ds.manager.find(Restructure, { where: { accountId: In(ids) }, order: { createdAt: 'DESC' } });
    const wo = await this.ds.manager.find(WriteOff, { where: { accountId: In(ids) }, order: { createdAt: 'DESC' } });
    return accounts.map((a) => {
      const l = last.find((x) => x.account_id === a.id);
      const p = promises.find((x) => x.accountId === a.id);
      return {
        ...a,
        lastContact: l ? { summary: l.summary, at: l.contacted_at, byName: l.by_name } : null,
        promise: p ? { amountCentavos: p.amountCentavos, promisedDate: p.promisedDate, broken: p.promisedDate < today, byName: p.byName } : null,
        callsToday: calls.find((x) => x.account_id === a.id)?.n ?? 0,
        restructureStatus: rs.find((x) => x.accountId === a.id)?.status ?? null,
        writeOffStatus: wo.find((x) => x.accountId === a.id && x.status !== 'REJECTED')?.status ?? null,
      };
    });
  }

  /** Delinquency overview: accounts and overdue per bucket, from the latest feed (prototype "Delinquency overview"). */
  async overview() {
    const today = await this.today();
    const rows: { bucket: string; accounts: number; overdue: string; outstanding: string }[] = await this.ds.query(
      `SELECT bucket, count(*)::int AS accounts, coalesce(sum(overdue_centavos), 0)::text AS overdue, coalesce(sum(outstanding_centavos), 0)::text AS outstanding
         FROM collection_accounts WHERE status = 'DELINQUENT' GROUP BY bucket`);
    const buckets = DPD_BUCKETS.map((b) => {
      const r = rows.find((x) => x.bucket === b.label);
      return { bucket: b.label, accounts: r?.accounts ?? 0, overdueCentavos: Number(r?.overdue ?? 0), outstandingCentavos: Number(r?.outstanding ?? 0) };
    });
    const [counts]: { restructures: number; writeoffs: number; broken: number; restructured: number; written_off: number }[] = await this.ds.query(
      `SELECT (SELECT count(*)::int FROM restructures WHERE status IN ('REQUESTED', 'PROPOSED')) AS restructures,
              (SELECT count(*)::int FROM write_offs WHERE status = 'RECOMMENDED') AS writeoffs,
              (SELECT count(*)::int FROM collection_promises p JOIN collection_accounts a ON a.id = p.account_id WHERE p.status = 'OPEN' AND a.status = 'DELINQUENT' AND p.promised_date < $1) AS broken,
              (SELECT count(*)::int FROM collection_accounts WHERE status = 'RESTRUCTURED') AS restructured,
              (SELECT count(*)::int FROM collection_accounts WHERE status = 'WRITTEN_OFF') AS written_off`, [today]);
    return {
      asOfDate: today,
      buckets,
      openRestructures: counts.restructures, pendingWriteOffs: counts.writeoffs, brokenPromises: counts.broken,
      restructuredAccounts: counts.restructured, writtenOffAccounts: counts.written_off,
      lastFeed: await this.lastFeedRun(),
      rules: { buckets: DPD_BUCKETS.map((b) => b.label), writeOffMinDpd: WRITE_OFF_MIN_DPD, contact: CONTACT_RULES },
    };
  }

  async detail(loanNo: string) {
    const m = this.ds.manager;
    const acc = await m.findOneBy(CollectionAccount, { loanNo });
    if (!acc) throw Errors.notFound('Loan');
    const [row] = await this.decorate([acc]);
    const { now, simulatedAt } = await this.clock.read();
    return {
      account: row,
      contacts: await m.find(CollectionContact, { where: { accountId: acc.id }, order: { contactedAt: 'DESC' } }),
      promises: await m.find(CollectionPromise, { where: { accountId: acc.id }, order: { createdAt: 'DESC' } }),
      restructures: await m.find(Restructure, { where: { accountId: acc.id }, order: { createdAt: 'DESC' } }),
      writeOffs: await m.find(WriteOff, { where: { accountId: acc.id }, order: { createdAt: 'DESC' } }),
      recoveries: await m.find(Recovery, { where: { accountId: acc.id }, order: { createdAt: 'DESC' } }),
      activities: await m.find(CollectionActivity, { where: { accountId: acc.id }, order: { createdAt: 'ASC' } }),
      contactRules: {
        ...CONTACT_RULES,
        now: now.toISOString(),
        simulatedAt: simulatedAt?.toISOString() ?? null,
        callsToday: row.callsToday,
        callBlockedReason: callBlockReason(now, row.callsToday),
      },
      writeOffEligible: acc.status === 'DELINQUENT' && acc.daysPastDue >= WRITE_OFF_MIN_DPD,
    };
  }

  /** Logs a call. Refused outside contact hours or above the daily limit; the refused attempt is itself recorded. */
  async logCall(loanNo: string, dto: { outcome: CallOutcome; note?: string }, user: User) {
    // Rules use the collections clock; the record keeps the real time too, so a demo clock cannot rewrite history.
    const { now, simulatedAt } = await this.clock.read();
    const realNow = new Date();
    const simulated = simulatedAt !== null;
    const today = manilaParts(now).date;
    const res = await this.ds.transaction(async (m) => {
      const acc = await this.lock(m, loanNo);
      const callsToday = await m.countBy(CollectionContact, { accountId: acc.id, channel: 'CALL', automated: false, contactDate: today });
      const blocked = callBlockReason(now, callsToday);
      if (blocked) return { kind: 'blocked' as const, blocked, accountId: acc.id, callsToday };
      const contact = await m.save(CollectionContact, m.create(CollectionContact, {
        accountId: acc.id, channel: 'CALL', outcome: dto.outcome, summary: `Call: ${OUTCOME_LABEL[dto.outcome]}`, note: dto.note?.trim() || null,
        byName: user.name, byUserId: user.id, automated: false, contactedAt: realNow, simulatedAt: simulated ? now : null, contactDate: today,
      }));
      await this.log(m, acc.id, user, 'CALL_LOGGED', { contactId: contact.id, outcome: dto.outcome, note: contact.note, contactedAt: realNow.toISOString(), ...(simulated ? { simulatedAt: now.toISOString() } : {}), rulesVersion: CONTACT_RULES.version });
      return { kind: 'ok' as const };
    });
    if (res.kind === 'blocked') {
      // Audit the refused attempt in its own transaction (nothing else was written).
      await this.ds.transaction((m) => this.log(m, res.accountId, user, 'CALL_BLOCKED', { reason: res.blocked, attemptedAt: realNow.toISOString(), ...(simulated ? { simulatedAt: now.toISOString() } : {}), callsToday: res.callsToday, rulesVersion: CONTACT_RULES.version }));
      throw new DomainError(HttpStatus.UNPROCESSABLE_ENTITY, 'CONTACT_RULE_BLOCKED', `Call blocked. ${res.blocked}`, { rulesVersion: CONTACT_RULES.version });
    }
    return this.detail(loanNo);
  }

  /** Records a promise to pay (amount and date). A new promise replaces the open one. */
  async recordPromise(loanNo: string, dto: { amountCentavos: number; promisedDate: string }, user: User) {
    const today = await this.today();
    const latest = addDays(today, PROMISE_MAX_DAYS_AHEAD);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dto.promisedDate) || Number.isNaN(Date.parse(`${dto.promisedDate}T00:00:00Z`)) || new Date(`${dto.promisedDate}T00:00:00Z`).toISOString().slice(0, 10) !== dto.promisedDate) {
      throw Errors.validation([{ field: 'promisedDate', message: 'Enter the promised payment date as YYYY-MM-DD' }]);
    }
    if (dto.promisedDate < today || dto.promisedDate > latest) {
      throw Errors.validation([{ field: 'promisedDate', message: `The promised date must be between today (${today}) and ${latest}` }]);
    }
    await this.ds.transaction(async (m) => {
      const acc = await this.lock(m, loanNo);
      this.requireStatus(acc, ['DELINQUENT'], 'record a promise to pay');
      if (dto.amountCentavos > acc.outstandingCentavos) {
        throw Errors.validation([{ field: 'amountCentavos', message: `The promised amount cannot be more than the outstanding balance of ${formatPhp(acc.outstandingCentavos)}` }]);
      }
      const prior = await m.findOneBy(CollectionPromise, { accountId: acc.id, status: 'OPEN' });
      if (prior) await m.update(CollectionPromise, { id: prior.id }, { status: 'REPLACED' });
      const p = await m.save(CollectionPromise, m.create(CollectionPromise, { accountId: acc.id, amountCentavos: dto.amountCentavos, promisedDate: dto.promisedDate, status: 'OPEN', byName: user.name, byUserId: user.id }));
      acc.nextAction = `Promise due ${dto.promisedDate}`;
      await m.save(CollectionAccount, acc);
      await this.log(m, acc.id, user, 'PROMISE_RECORDED', {
        promiseId: p.id, amountCentavos: dto.amountCentavos, promisedDate: dto.promisedDate,
        replaced: prior ? { amountCentavos: prior.amountCentavos, promisedDate: prior.promisedDate, broken: prior.promisedDate < today } : null,
      });
    });
    return this.detail(loanNo);
  }
}
