import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { slaFor } from '../applications/sla';
import { ApplicationStatus } from '../applications/application.entity';
import {
  collectionsPerformance, completedStages, decisionMix, funnel, NOT_AVAILABLE, portfolioBuckets, turnaround,
} from './metrics';
import { CollectionsReport, DecisionMixReport, FunnelReport, PortfolioReport, TurnaroundReport } from './report.types';

/**
 * Read-only reports (PRD LND-RPT-001 to 005). Each call runs a few read queries and hands the rows to the pure
 * functions in metrics.ts. Nothing here writes, so no case activity rows (design D1: live queries, no snapshot tables).
 */
@Injectable()
export class ReportsService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  private asOf() {
    return new Date().toISOString();
  }

  async funnel(): Promise<FunnelReport> {
    const rows = await this.ds.query(
      `SELECT a.channel, p.code AS "productCode", p.name AS "productName",
              a.submitted_at IS NOT NULL AS submitted, a.approved_at IS NOT NULL AS approved, a.status = 'DECLINED' AS declined,
              EXISTS (SELECT 1 FROM loan_accounts l WHERE l.application_id = a.id) AS booked
         FROM applications a JOIN products p ON p.id = a.product_id`,
    );
    return { asOf: this.asOf(), ...funnel(rows) };
  }

  async turnaround(): Promise<TurnaroundReport> {
    const rows: { applicationId: string; fromStatus: string | null; toStatus: string | null; actorName: string; actorRole: string; createdAt: Date }[] = await this.ds.query(
      `SELECT application_id AS "applicationId", from_status AS "fromStatus", to_status AS "toStatus", actor_name AS "actorName",
              actor_role AS "actorRole", created_at AS "createdAt"
         FROM case_activities
        WHERE to_status IS NOT NULL
        ORDER BY application_id, created_at`,
    );
    const open: { status: ApplicationStatus; statusChangedAt: Date }[] = await this.ds.query(
      `SELECT status, status_changed_at AS "statusChangedAt" FROM applications WHERE status NOT IN ('DRAFT', 'DECLINED', 'DISBURSED')`,
    );
    const now = new Date();
    const past = new Map<string, number>();
    for (const a of open) {
      if (slaFor(a.status, a.statusChangedAt, now)?.state === 'BREACHED') past.set(a.status, (past.get(a.status) ?? 0) + 1);
    }
    return {
      asOf: now.toISOString(),
      ...turnaround(completedStages(rows)),
      openPastSla: [...past.entries()].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count),
    };
  }

  async decisions(): Promise<DecisionMixReport> {
    // Latest decision per application (a retry after an outage replaces the pending one). DISTINCT ON only trims the
    // rows; decisionMix applies the same rule and is the tested one.
    const decisions = await this.ds.query(
      `SELECT DISTINCT ON (application_id) application_id AS "applicationId", sequence, outcome, result->'reasons' AS reasons, routing
         FROM decision_records
        ORDER BY application_id, sequence DESC`,
    );
    const recs = await this.ds.query(
      `SELECT application_id AS "applicationId", is_override AS "isOverride", override_reason_code AS "overrideReasonCode"
         FROM recommendations WHERE active`,
    );
    return { asOf: this.asOf(), ...decisionMix(decisions, recs) };
  }

  async portfolio(): Promise<PortfolioReport> {
    const [booked] = await this.ds.query(`SELECT count(*)::int AS n, coalesce(sum(principal_centavos), 0)::bigint AS principal FROM loan_accounts`);
    const accounts = await this.ds.query(`SELECT bucket, status, outstanding_centavos::bigint AS "outstandingCentavos" FROM collection_accounts`);
    const [feed] = await this.ds.query(`SELECT max(as_of_date)::text AS "asOfDate" FROM collection_feed_runs`);
    return {
      asOf: this.asOf(),
      bookedCount: booked.n,
      bookedPrincipalCentavos: Number(booked.principal),
      feedAsOf: feed?.asOfDate ?? null,
      ...portfolioBuckets(accounts.map((a: { bucket: string; status: string; outstandingCentavos: string }) => ({ ...a, outstandingCentavos: Number(a.outstandingCentavos) }))),
      vintageCurves: NOT_AVAILABLE.vintageCurves,
      rollRates: NOT_AVAILABLE.rollRates,
      nplRatio: NOT_AVAILABLE.nplRatio,
    };
  }

  async collections(): Promise<CollectionsReport> {
    const accounts = await this.ds.query(`SELECT id, status, bucket FROM collection_accounts`);
    const contacts = await this.ds.query(`SELECT account_id AS "accountId", channel, outcome, automated FROM collection_contacts`);
    const [{ n: promises }] = await this.ds.query(`SELECT count(*)::int AS n FROM collection_promises`);
    const [{ total: writtenOff }] = await this.ds.query(`SELECT coalesce(sum(amount_centavos), 0)::bigint AS total FROM write_offs WHERE status = 'WRITTEN_OFF'`);
    const [{ total: recovered }] = await this.ds.query(`SELECT coalesce(sum(amount_centavos), 0)::bigint AS total FROM recoveries`);
    return { asOf: this.asOf(), ...collectionsPerformance(accounts, contacts, promises, Number(writtenOff), Number(recovered)) };
  }
}
