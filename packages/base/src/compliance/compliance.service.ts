import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CaseService } from '../applications/case.service';
import { User } from '../auth/user.entity';
import { DomainError, Errors } from '@whitebank/core';
import { KYC_AML, KycAmlPort } from '@whitebank/contracts';
import { AmlEscalation } from './aml-escalation.entity';

/** How many case activity rows the audit log returns (spec compliance-escalation). */
export const AUDIT_LOG_LIMIT = 300;

const alreadyExported = () => new DomainError(HttpStatus.CONFLICT, 'INVALID_STATE', 'This escalation was already reviewed and exported.');

/** Compliance (PRD F6): AML escalation review and export, and a read-only audit log of case activity. */
@Injectable()
export class ComplianceService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly cases: CaseService,
    @Inject(KYC_AML) private readonly aml: KycAmlPort,
  ) {}

  /** Every escalation, open first, then newest. */
  listEscalations() {
    return this.ds.query(
      `SELECT e.id, e.application_id AS "applicationId", a.ref AS "applicationRef", ap.full_name AS "subjectName", e.match_summary AS "matchSummary",
              e.status, e.opened_at AS "openedAt", e.reviewed_at AS "reviewedAt", u.name AS "reviewedByName", e.review_note AS "reviewNote",
              e.export_reference AS "exportReference"
         FROM aml_escalations e
         JOIN applications a ON a.id = e.application_id
         JOIN applicants ap ON ap.id = a.applicant_id
         LEFT JOIN users u ON u.id = e.reviewed_by_id
        ORDER BY (e.status = 'OPEN') DESC, e.opened_at DESC`,
    );
  }

  /**
   * Mark reviewed and export through the simulated AML service (KycAmlPort, design D4). The external call runs before
   * the row lock; it is idempotent per escalation, so a retry after an outage gets the same reference. On an outage the
   * ExternalServiceError becomes a 503 and the escalation stays OPEN.
   */
  async export(id: string, note: string, user: User) {
    const pre = await this.ds.manager.findOneBy(AmlEscalation, { id });
    if (!pre) throw Errors.notFound('AML escalation');
    if (pre.status !== 'OPEN') throw alreadyExported();
    const [app] = await this.ds.query(`SELECT ref FROM applications WHERE id = $1`, [pre.applicationId]);
    const { reference } = await this.aml.exportEscalation({ escalationId: pre.id, applicationRef: app.ref, matchSummary: pre.matchSummary, note });
    return this.ds.transaction(async (m) => {
      const e = await m.findOne(AmlEscalation, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!e) throw Errors.notFound('AML escalation');
      if (e.status !== 'OPEN') throw alreadyExported();
      Object.assign(e, { status: 'EXPORTED', reviewedById: user.id, reviewedAt: new Date(), reviewNote: note, exportReference: reference });
      await m.save(AmlEscalation, e);
      await this.cases.log(m, e.applicationId, user, 'AML_REVIEWED_EXPORTED', { escalationId: e.id, exportReference: reference, note });
      return e;
    });
  }

  /** The latest case activity rows, newest first (who, what, when, on which case). */
  audit(limit = AUDIT_LOG_LIMIT) {
    return this.ds.query(
      `SELECT c.id, c.created_at AS "createdAt", c.actor_name AS "actorName", c.actor_role AS "actorRole", c.action, c.from_status AS "fromStatus",
              c.to_status AS "toStatus", c.details, a.id AS "applicationId", a.ref AS "applicationRef", ap.full_name AS "applicantName"
         FROM case_activities c
         JOIN applications a ON a.id = c.application_id
         JOIN applicants ap ON ap.id = a.applicant_id
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT $1`,
      [limit],
    );
  }
}
