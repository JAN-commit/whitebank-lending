import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { User } from '../auth/user.entity';
import { Product } from '../catalog/product.entity';
import { DomainError, Errors, humanize } from '@whitebank/core';
import { AutomationMode, HarnessCase, Outcome, runHarness } from '@whitebank/decision';
import { RuleSet, RuleSetStatus } from '../decision/rule-set.entity';
import { ConfigActivity } from './config-activity.entity';
import { applyChanges, RuleChanges, validateRuleSet } from './rule-changes';

/** F8 edits the personal loan rule sets only; the home loan rule set (HL-RS-1) is not edited in this release. */
const PRODUCT_CODE = 'PL';

/** Initials only ("Bea Ramirez" -> "B. R."), for roles that cannot open cases. */
export const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).map((p) => `${p[0]}.`).join(' ');

/** PRD F8: rule set drafts, harness, four-eyes publishing, automation mode and kill switch, with a change log. */
@Injectable()
export class GovernanceService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Configuration change log row (who, which role, what, when), in the same transaction as the change. */
  private async log(m: EntityManager, user: User, action: string, target: string, details: Record<string, unknown> = {}) {
    await m.insert(ConfigActivity, { actorId: user.id, actorName: user.name, actorRole: user.role, action, target, details: details as never });
  }

  private product(m: EntityManager, lock = false) {
    return m.findOneOrFail(Product, { where: { code: PRODUCT_CODE }, ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}) });
  }

  async overview() {
    const m = this.ds.manager;
    const product = await this.product(m);
    const sets = (await m.find(RuleSet, { order: { createdAt: 'ASC', version: 'ASC' } })).filter((r) => r.version.startsWith('PL-RS-'));
    const ids = [...new Set(sets.flatMap((r) => [r.createdById, r.reviewedById]).filter((x): x is string => !!x))];
    const people = ids.length ? await m.find(User, { where: { id: In(ids) } }) : [];
    const name = new Map(people.map((p) => [p.id, p.name]));
    const activity = await m.find(ConfigActivity, { order: { createdAt: 'DESC' }, take: 50 });
    return {
      product: {
        code: product.code, name: product.name, activeRuleSetVersion: product.activeRuleSetVersion, automationMode: product.automationMode,
        killSwitch: product.killSwitch, minAmountCentavos: product.minAmountCentavos, maxAmountCentavos: product.maxAmountCentavos,
      },
      ruleSets: sets.map((r) => ({
        ...r,
        createdByName: r.createdById ? name.get(r.createdById) ?? null : null,
        reviewedByName: r.reviewedById ? name.get(r.reviewedById) ?? null : null,
        active: r.version === product.activeRuleSetVersion,
      })),
      activity,
    };
  }

  async createDraft(changes: RuleChanges, changeNote: string, user: User) {
    return this.ds.transaction(async (m) => {
      const product = await this.product(m);
      const base = await m.findOneByOrFail(RuleSet, { version: product.activeRuleSetVersion });
      // Next number across every version, drafts included; the table lock keeps two drafts from taking the same one.
      await m.query(`LOCK TABLE rule_sets IN SHARE ROW EXCLUSIVE MODE`);
      const [{ n }] = await m.query(`SELECT COALESCE(MAX((regexp_match(version, '^PL-RS-(\\d+)$'))[1]::int), 0) + 1 AS n FROM rule_sets`);
      const version = `PL-RS-${n}`;
      const config = applyChanges(base.config, version, changes);
      validateRuleSet(config, product);
      const draft = await m.save(RuleSet, m.create(RuleSet, { version, config, status: 'DRAFT', baseVersion: base.version, changeNote, createdById: user.id, publishedAt: null }));
      await this.log(m, user, 'RULE_SET_DRAFTED', version, { baseVersion: base.version, changes, changeNote });
      return draft;
    });
  }

  private async lockSet(m: EntityManager, version: string) {
    const r = await m.findOne(RuleSet, { where: { version }, lock: { mode: 'pessimistic_write' } });
    if (!r) throw Errors.notFound('Rule set');
    return r;
  }

  private requireStatus(r: RuleSet, s: RuleSetStatus, action: string) {
    if (r.status !== s) throw new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', `You cannot ${action} rule set ${r.version} while it is ${humanize(r.status)}.`, { currentStatus: r.status });
  }

  async updateDraft(version: string, changes: RuleChanges, changeNote: string | undefined, user: User) {
    return this.ds.transaction(async (m) => {
      const r = await this.lockSet(m, version);
      if (r.createdById !== user.id) throw Errors.forbidden('Only the author can edit a draft rule set');
      this.requireStatus(r, 'DRAFT', 'edit');
      const base = await m.findOneByOrFail(RuleSet, { version: r.baseVersion! });
      r.config = applyChanges(base.config, version, changes);
      validateRuleSet(r.config, await this.product(m));
      if (changeNote) r.changeNote = changeNote;
      await m.save(RuleSet, r);
      await this.log(m, user, 'RULE_SET_EDITED', version, { changes, ...(changeNote ? { changeNote } : {}) });
      return r;
    });
  }

  /**
   * Re-decides the latest decision of every past personal loan case under the candidate version. Read-only: no case
   * changes and no activity is written. Names show as initials except to Compliance.
   */
  async harness(version: string, user: User) {
    const candidate = await this.ds.manager.findOneBy(RuleSet, { version });
    if (!candidate) throw Errors.notFound('Rule set');
    const rows: { application_id: string; ref: string; full_name: string; inputs: HarnessCase['inputs']; outcome: Outcome; score: number | null; rule_set_version: string }[] = await this.ds.query(
      `SELECT DISTINCT ON (d.application_id) d.application_id, a.ref, ap.full_name, d.inputs, d.outcome, d.score, d.rule_set_version
         FROM decision_records d
         JOIN applications a ON a.id = d.application_id
         JOIN applicants ap ON ap.id = a.applicant_id
        WHERE d.rule_set_version LIKE 'PL-RS-%'
        ORDER BY d.application_id, d.sequence DESC`,
    );
    const shown = (name: string) => (user.role === 'COMPLIANCE' ? name : initialsOf(name));
    const cases: HarnessCase[] = rows
      .sort((x, y) => x.ref.localeCompare(y.ref))
      .map((r) => ({
        applicationId: r.application_id, ref: r.ref, applicantName: shown(r.full_name), inputs: r.inputs,
        before: { outcome: r.outcome, score: r.score, ruleSetVersion: r.rule_set_version },
      }));
    return runHarness(cases, candidate.config);
  }

  async submit(version: string, user: User) {
    return this.ds.transaction(async (m) => {
      const r = await this.lockSet(m, version);
      if (r.createdById !== user.id) throw Errors.forbidden('Only the author can submit a draft rule set');
      this.requireStatus(r, 'DRAFT', 'submit');
      Object.assign(r, { status: 'IN_REVIEW', submittedAt: new Date() });
      await m.save(RuleSet, r);
      await this.log(m, user, 'RULE_SET_SUBMITTED', version);
      return r;
    });
  }

  /**
   * A second person publishes or rejects. Publishing makes the version the product's active rule set for new
   * submissions; cases already submitted keep the version pinned at submission. A draft based on a version that is no
   * longer active is refused (it would silently drop changes published since).
   */
  async review(version: string, approve: boolean, note: string, user: User) {
    return this.ds.transaction(async (m) => {
      const r = await this.lockSet(m, version);
      this.requireStatus(r, 'IN_REVIEW', approve ? 'approve' : 'reject');
      if (r.createdById === user.id) throw Errors.makerChecker('You drafted this rule set. A different person must approve or reject it.');
      const product = await this.product(m, true);
      if (approve && r.baseVersion !== product.activeRuleSetVersion) {
        throw new DomainError(HttpStatus.CONFLICT, 'STALE_RULE_SET_BASE', `${r.version} was drafted from ${r.baseVersion}, but ${product.activeRuleSetVersion} is now active. Reject it and draft again from the active version.`);
      }
      Object.assign(r, { status: approve ? 'PUBLISHED' : 'REJECTED', reviewedById: user.id, reviewedAt: new Date(), reviewNote: note, publishedAt: approve ? new Date() : null });
      await m.save(RuleSet, r);
      if (approve) {
        const previous = product.activeRuleSetVersion;
        product.activeRuleSetVersion = version;
        await m.save(Product, product);
        await this.log(m, user, 'RULE_SET_PUBLISHED', version, { previous, note });
      } else {
        await this.log(m, user, 'RULE_SET_REJECTED', version, { note });
      }
      return r;
    });
  }

  /** Automation mode and kill switch apply to the next decision and are logged with a reason. */
  async setAutomation(change: { mode?: AutomationMode; killSwitch?: boolean }, reason: string, user: User) {
    if (change.mode === undefined && change.killSwitch === undefined) throw Errors.validation([{ field: 'mode', message: 'Choose an automation mode or the kill switch' }]);
    return this.ds.transaction(async (m) => {
      const product = await this.product(m, true);
      const before = { mode: product.automationMode, killSwitch: product.killSwitch };
      if (change.mode) product.automationMode = change.mode;
      if (change.killSwitch !== undefined) product.killSwitch = change.killSwitch;
      await m.save(Product, product);
      const after = { mode: product.automationMode, killSwitch: product.killSwitch };
      const action = after.killSwitch !== before.killSwitch ? (after.killSwitch ? 'KILL_SWITCH_ON' : 'KILL_SWITCH_OFF') : 'AUTOMATION_MODE_CHANGED';
      await this.log(m, user, action, product.code, { before, after, reason });
      return { automationMode: product.automationMode, killSwitch: product.killSwitch };
    });
  }
}
