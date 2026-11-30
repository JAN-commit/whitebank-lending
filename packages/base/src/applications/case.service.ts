import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { User } from '../auth/user.entity';
import { Errors } from '@whitebank/core';
import { isLoanOps } from '@whitebank/shared';
import { Application, ApplicationStatus } from './application.entity';
import { CaseActivity } from './case-activity.entity';

export type Actor = Pick<User, 'id' | 'name' | 'role'> | 'SYSTEM';

/** Shared helpers for state changes: row lock, state check, update + activity in one transaction. */
@Injectable()
export class CaseService {
  /** SELECT ... FOR UPDATE: concurrent actions on one application run one after another. */
  async lock(m: EntityManager, id: string): Promise<Application> {
    const app = await m.findOne(Application, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!app) throw Errors.notFound('Application');
    return app;
  }

  requireStatus(app: Application, allowed: ApplicationStatus[], action: string) {
    if (!allowed.includes(app.status)) throw Errors.invalidState(app.status, action);
  }

  async transition(
    m: EntityManager,
    app: Application,
    to: ApplicationStatus,
    actor: Actor,
    action: string,
    details: Record<string, unknown> = {},
    patch: Partial<Application> = {},
  ): Promise<Application> {
    const from = app.status;
    Object.assign(app, patch, { status: to, statusChangedAt: new Date() });
    const saved = await m.save(Application, app);
    await this.log(m, app.id, actor, action, details, from, to);
    return saved;
  }

  async log(m: EntityManager, applicationId: string, actor: Actor, action: string, details: Record<string, unknown> = {}, from: string | null = null, to: string | null = null) {
    await m.insert(CaseActivity, {
      applicationId,
      actorId: actor === 'SYSTEM' ? null : actor.id,
      actorName: actor === 'SYSTEM' ? 'System' : actor.name,
      actorRole: actor === 'SYSTEM' ? 'SYSTEM' : actor.role,
      action,
      fromStatus: from,
      toStatus: to,
      details: details as never,
    });
  }
}

/**
 * Who may see a case. Branch and loan officers see all; approvers once it was recommended; ops once it was approved.
 * Compliance reads every case (F6, read-only: no case-changing route lists COMPLIANCE in @Roles).
 */
export function canView(user: Pick<User, 'role'>, app: Pick<Application, 'recommendedAt' | 'approvedAt'>): boolean {
  if (user.role === 'LOAN_OFFICER' || user.role === 'BRANCH_OFFICER' || user.role === 'COMPLIANCE') return true;
  if (user.role === 'APPROVER') return app.recommendedAt !== null;
  if (isLoanOps(user.role)) return app.approvedAt !== null;
  return false;
}

export function manilaToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
