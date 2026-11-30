# Proposal

PRD flows F3, F4, F5, F6, F7, F8 and Reports (LND-RPT-001 to 005), lifting the `docs/build-plan.md` section 8 deferral of 28 Nov 2026.

## Why

John cut the app to the required slice on 28 Nov 2026; on 30 Nov he decided to restore the deferred flows from the earlier full-scope build (commit `a0c8c33`) so the submission covers the PRD excerpt. Order: F6, F8, F3/F4, F5/F7 and Reports. A flow not finished and tested by the freeze (1 Dec 2026, 09:00) is dropped from this change and stays a documented deferral.

## What Changes

- Roles `COMPLIANCE`, `CREDIT_RISK`, `COLLECTIONS`, `TENANT_ADMIN` return.
- F6: sanctions decline opens an AML escalation for Compliance; every decline sends a plain borrower notice; Compliance audit log.
- F8: rule set drafts, harness, four-eyes publish, automation mode, kill switch.
- F3: ID and payslip scan, income mismatch confirmation, verified income source.
- F4: partner spreadsheet and email intake into drafts.
- F5: home loan product, collateral, appraisal and LTV, credit committee, amortizing schedule (ADR-001 R3a restored).
- F7: delinquency feed, collector queue, contacts, promises, restructuring, write-off and recovery.
- Reports LND-RPT-001 to 005.
- Simulator control unchanged: every staff role, the restored roles included, may change a simulated service mode and sees the Simulated services link (design D7).
- Loan operations stays one role (`LOAN_OPS`, change `merge-loan-ops-roles`): the restored flows give loan ops the lien, insurance and conditions steps, and any other loan ops user confirms a booking.
- **BREAKING (data)**: one new migration after `Init`; `ENGINE_VERSION` becomes `engine-1.2.0`.

## Capabilities

### New Capabilities
- `branch-assisted-capture`: F3 document scan and income confirmation.
- `partner-intake`: F4 spreadsheet and email intake.
- `home-loan-committee`: F5 collateral, LTV and committee.
- `compliance-escalation`: F6 escalation, borrower notice, audit log.
- `collections`: F7.
- `rule-governance`: F8.
- `reporting`: Reports.

### Modified Capabilities
- `credit-decision`, `loan-application`, `referral-approval`, `loan-booking`, `permission-aware-actions`, `staff-home`. ADR-001 (R3a) and ADR-002 (R1, R2) are amended; the ADR-002 simulators note stays as is.

## Impact

- `packages/shared/src/` (roles, amortizing money), `packages/core/src/` (role names), `packages/contracts/src/` (new ports), `packages/decision/src/` (income basis, secured trigger, routing, harness).
- `packages/base/src/`: new modules `intake`, `collateral`, `compliance`, `collections`, `governance`, `reports`; changed `applications`, `decision`, `booking`, `catalog` (home loan product, quote), `documents` (scan, intake and minutes documents), `database` (one migration).
- `apps/api/src/` (simulators, seed), `apps/api/test/` (e2e per flow), `packages/fixtures/src/`, `packages/ui/src/`, `apps/backoffice/app/` (new screens).

## Out of scope

- F1, F2, the bureau outage case, maker-checker for booking, money rounding of add-on loans: unchanged.
- Still deferred: borrower apps, salary loans, real uploads, repayments and accruals, PEP and adverse media, multi-tenancy, SSO, LND-RPT-006 and 007, the separate admin app (its screens move into the back office).
