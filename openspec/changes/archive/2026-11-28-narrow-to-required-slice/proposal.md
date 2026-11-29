## Why

John decided on 28 Nov 2026 to keep only the required slice (F1, F2, failure case) and its five roles, so every part
of the submission is something he can defend in full. The rest is deferred in `docs/build-plan.md` section 8 and kept
on the tag `archive/full-scope`.

## What Changes

- Roles: keep `BRANCH_OFFICER`, `LOAN_OFFICER`, `APPROVER`, `LOAN_OPS`, `LOAN_OPS_SUPERVISOR`. Remove `COLLECTIONS`,
  `COMPLIANCE`, `CREDIT_RISK`, `TENANT_ADMIN` and `REPORT_ROLES` (`packages/shared/src/roles.ts`).
- Flows removed: F3 to F8 and Reports (list in build plan section 8). Kept: F1, F2 and the failure case.
- Decision engine (`packages/decision`): drop `incomeBasis`, secured and amortizing pricing inputs, the
  `RF_SECURED_COMMITTEE` and `RF_DECLARED_INCOME_KEPT` triggers, `routing.ts` and `harness.ts`. The decision service
  maps the outcome straight to the case status.
- Money (`packages/shared/src/money.ts`): drop the amortizing schedule; ADR-001 R3a removed.
- Ports and simulators: drop OCR, AML, appraisal, delinquency feed and core servicing.
- Database: one `Init` migration for the slice replaces the fourteen earlier ones. A database migrated by the earlier
  ones (local dev and test, the container volume, a Render database) must be dropped and recreated before deploying
  this; there is no data to keep (synthetic demo cases only). README and build plan section 10 give the reset step.
- Back office and admin console: remove the screens of the removed flows; the admin console keeps the simulator
  toggles only, offered to the loan operations supervisor at sign-in.

## Modules that change

- `packages/shared/src/` (roles, money), `packages/core/src/domain-error.ts` (role names), `packages/contracts/src/`
  (ports), `packages/decision/src/` (engine, types, index), `packages/fixtures/src/` (seed users and applicants).
- `packages/base/src/`: removed modules `collections`, `compliance`, `governance`, `reports`, `collateral`, `intake`;
  changed `applications`, `decision`, `booking`, `catalog`, `documents`, `database` (entities, one migration).
- `apps/api/src/` (simulators, seed) and `apps/api/test/` (removed and adjusted e2e specs).
- `packages/ui/src/` (types, roles, labels, schemas, login picker, shell), `apps/backoffice/`, `apps/admin/`.

## Capabilities

- `credit-decision`: ADDED "Decision is logged in case activity" (replaces "Decision writes case activity", which also required the F6 AML escalation); REMOVED "Verified income comes from the confirmed payslip scan".
- `reporting`: REMOVED (whole capability; `openspec/specs/reporting/` is deleted on archive).

## Out of scope

- No change to F1, F2, the failure case, maker-checker, authority limits, money rounding, idempotent booking or the
  rate limits. Their specs (`referral-approval`, `loan-booking`, `api-rate-limiting`, `staff-form-validation`,
  `code-standards`) do not change.
- The customer site placeholder (`apps/web`) does not change.
