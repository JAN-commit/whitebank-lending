## Why

The PRD lists reporting as phase 1 (LND-RPT-001 to 007), but this build has no Reports screen. The build plan
deferred it as an MVP scope cut, which leaves a visible PRD gap (QA checklist UC-24). John decided on 27 Nov 2026 to
build RPT-001 to 005 as read-only reports on data the system already stores.

## What Changes

- New read-only API `GET /reports/{funnel,turnaround,decisions,portfolio,collections}` in a new `reports` module in
  `packages/base`. Live SQL aggregation per request. No new tables, no migration.
- RPT-001 origination funnel by channel and product: started, submitted, approved, declined, booked.
- RPT-002 turnaround and SLA compliance by stage, team (role) and user, from case activity history.
- RPT-003 decision mix: auto-approve, auto-decline, referred, pending manual review, overridden, with reason codes,
  straight-through processing rate and override rate.
- RPT-004 portfolio quality: delinquency buckets and 90+ days balance from the delinquency feed. Vintage curves, roll
  rates and NPL ratio are returned as not available, with the reason.
- RPT-005 collections performance: contact rate and recovery against write-offs. Promise-kept rate and cure rate are
  returned as not available, with the reason.
- Access per PRD 4.1: `LOAN_OFFICER`, `APPROVER`, `COLLECTIONS`, `CREDIT_RISK`, `COMPLIANCE`, `TENANT_ADMIN`, checked
  in the API. `BRANCH_OFFICER` and `LOAN_OPS` get `403`.
- Back office: a Reports nav group with five pages. Credit risk and tenant admin users can now sign in to the back
  office, where they see Reports only, plus the existing link to the admin console.

## Out of scope

- RPT-006 scheduled exports and data warehouse feed; RPT-007 regulatory extracts. Stay deferred.
- Metrics that need data this build does not have: vintage curves, roll rates, NPL ratio (no monthly delinquency
  history, no portfolio balance from core), promise-kept and cure rates, auto-approved loan performance (no payment
  data from core).
- Date range filters, charts library, CSV download, snapshot or reporting tables.
- Borrower self-service (LND-SS) stays deferred.

## Capabilities

### New Capabilities
- `reporting`: read-only management reports over origination, decisions, SLA and collections data, with role access.

### Modified Capabilities
- None. Existing specs (credit-decision, referral-approval, loan-booking) do not change.

## Impact

- Code: `packages/base/src/reports/` (module, controller, service, pure metric functions), `base.module.ts`;
  `apps/backoffice/app/reports/*`, `components/Shell.tsx`, `app/login/page.tsx`, `lib/queues.ts` (landing for the two
  admin roles); types in `packages/ui/src/types.ts`.
- Tests: unit spec for metric functions, `apps/api/test/reports.e2e-spec.ts`.
- Docs: build plan scope (RPT-001 to 005 moved in), design notes limitations, README screens, AI evidence log.
