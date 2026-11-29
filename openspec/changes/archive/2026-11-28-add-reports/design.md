## Context

The PRD makes reporting phase 1 (LND-RPT-001 to 007). The build plan deferred it. On 27 Nov 2026 John chose to build
RPT-001 to 005 as read-only reports over existing tables, with three decisions: show only metrics the data supports
and label the rest, compute live per request, and give access to the six PRD 4.1 roles in the back office.

Data that exists: `applications` (channel, product, status, `submitted_at`, `approved_at`), `case_activities` (from
and to status, actor, role, time), `decision_records` (append-only, `sequence`, outcome, `result.reasons`),
`recommendations` (`active`, `is_override`, `override_reason_code`), `loan_accounts`, and the collections tables
(`collection_accounts` hold the latest feed state per loan; contacts, promises, write-offs, recoveries). There is no
monthly delinquency history, no repayment data and no portfolio balance from core. Feed loans are not linked to
`loan_accounts`.

## Goals / Non-Goals

**Goals:** RPT-001 to 005 with exact, testable definitions; role check in the API; honest "not available" for metrics
without data; plain-language screens.

**Non-Goals:** RPT-006 and 007, date filters, CSV, charts library, snapshot tables, borrower self-service.

## Decisions

**D1. Live aggregation in a `ReportsService` (John's choice).** Each endpoint runs a few read queries through the
TypeORM `DataSource` and passes rows to pure functions in `reports/metrics.ts` that do the counting and rates.
- Alternative: snapshot or reporting tables refreshed by a job. Rejected: needs a migration, a refresh job and can show
  stale numbers; not needed at demo data sizes.
- Why split pure functions from queries: the metric rules (rounding, null denominators, stage durations) get unit
  tests without a database, the same pattern as `packages/decision`.

**D2. Rates as integer tenths of a percent, rounded half up, `null` on a zero denominator.** One helper
`rateTenths(numerator, denominator)` using integer math: `Math.floor((n * 2000 + d) / (2 * d))`. Keeps the
"no floats for business numbers" rule (ADR-001) and makes tests exact. Average hours are returned as integer tenths
of an hour on the same rule.
- Alternative: return floats and round in the UI. Rejected: rounding would differ between screens and tests.

**D3. Not-available metrics are typed, not omitted.** Shape `{ available: false, reason: string }` for vintage curves,
roll rates, NPL ratio, promise-kept rate, cure rate, auto-approved loan performance. The screen shows the reason.
NPL ratio is not available because the denominator (whole portfolio outstanding balance) does not exist: booked loans
have no repayments recorded and the feed only holds delinquent loans. Mixing the two would give a wrong ratio.
- Alternative: seed simulated monthly history and payments. Rejected by John: more migration and seed work for
  synthetic numbers that would be hard to defend.

**D4. Stage durations from case activities.** For each case, order activities by time. A row with `to_status = S`
opens stage S; the next row with `from_status = S` closes it. Duration = close minus open. The closer's `actor_role`
is the team and `actor_name` the user. SLA target comes from `SLA_HOURS` in `applications/sla.ts` (one source of
truth). Stages still open are not in averages; open cases past SLA use the existing `slaFor`.

**D5. Latest decision per application, classified by routing.** `DISTINCT ON (application_id) ... ORDER BY sequence
DESC`, reading `outcome`, `result.reasons` and `routing`. A retry after an outage replaces the pending result. The mix
uses `routing.status` (where the case really went), not the engine `outcome`, because `routeDecision` sends an engine
APPROVE or non-knockout DECLINE to an officer when the kill switch is on or automation is SHADOW or OFF. Counting by
outcome would inflate the straight-through rate exactly when those controls are used. A null `routing` (records from
before F8) is treated as LIVE, so it is re-derived with `routeDecision(result, { mode: 'LIVE', killSwitch: false })`,
reusing the pure function instead of copying its rules. Found by the proposal verifier.

**D6. Collections definitions.** Delinquent accounts = feed accounts not `WRITTEN_OFF` and past due (bucket not `Current`), one `isDelinquent` function shared with the portfolio report. The first version used two definitions; the walk-through showed portfolio 5 vs collections 6 because a restructured loan was back at 0 days past due. Contact rate = accounts with a
non-automated `CALL` contact whose outcome is `SPOKE_TO_BORROWER`, over delinquent accounts. Recovery rate = sum of
recoveries over sum of approved write-offs.

**D8. Labels on the screen, codes in the API.** The decision mix returns reason codes with counts only. Engine messages
carry one case's figures ("Score 520 is below the minimum 550"), so using one as the label of a group of cases would
mislead. The back office labels codes with fixed maps in `packages/ui/src/format.ts`, as it already does for override
reasons. Found by the independent code review.

**D7. Access.** `@Roles(...REPORT_ROLES)` on the controller, with `REPORT_ROLES` defined once in `packages/shared/src/roles.ts` and
reused by the back office sidebar through `@whitebank/ui/roles` (ADR-002 R2 allows ui -> shared); the existing AuthGuard returns 401 and 403. In the back office, `CREDIT_RISK` and `TENANT_ADMIN` are no
longer filtered out of the login picker; their landing becomes `/reports/funnel` and their sidebar shows Reports plus
the admin console link. They still cannot open case screens because those endpoints keep their own role checks. The sidebar per role is plain data in `apps/backoffice/lib/nav.ts`, so the two screen Scenarios have unit tests (`lib/nav.test.ts`); there is still no browser test.

## Risks / Trade-offs

- [Live queries slow down with real volumes] -> acceptable for the MVP; documented "reconsider if" in design notes
  (move to a read replica or snapshot tables).
- [Definitions differ from what the bank expects, for example contact rate] -> each definition is written in the spec
  and shown as a one-line note on the screen.
- [Two admin roles now sign in to the back office] -> their access is only what the API allows; covered by e2e that
  they get 403 on case actions.
- [Report numbers move as demo data changes] -> e2e tests assert on deltas around the cases they create, not on
  absolute totals.

## Migration Plan

No schema change. Deploy is code only; rollback is reverting the change.

## Open Questions

- None blocking. Date range filters can be added later as query parameters without changing the shapes.
